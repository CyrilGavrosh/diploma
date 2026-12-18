from .roles import role_for
from decimal import Decimal, InvalidOperation

from django.core.exceptions import ValidationError, ObjectDoesNotExist
from django.core.paginator import Paginator
from django.db import IntegrityError
from django.db.models import Q, Max
from django.http import JsonResponse
from django.middleware.csrf import get_token
from django.shortcuts import get_object_or_404
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_http_methods

from .accounts import error
from .models import Proposal, Membership, City, Feature, Specialty
from .office import decide, EDITORS, snapshot, records

PENDING = ("submitted", "review")


def summary(item):
    return dict(id=item.pk, school=item.institution.short_name or item.institution.name,
                author=item.author.username, kind=item.changes.get("kind"), status=item.status,
                date=item.created_at, added=not item.changes.get("id"),
                revision=item.changes.get("revision"))


def display(school, key, value):
    if key == "available":
        return {True: "Есть", False: "Нет", "yes": "Есть", "no": "Нет"}.get(value, "Нет данных")
    if key == "dormitory":
        return "Да" if value in (True, "on", "true", "1") else "Нет"
    if key == "buildings":
        return ", ".join(display(school, "building", pk) for pk in sorted(map(int, value or [])))
    if value is None or value == "":
        return ""
    if key == "building":
        building = school.building_set.filter(pk=value).first()
        return f"{building.name} · {building.address}" if building else f"№{value}"
    if key in ("location", "specialty", "feature"):
        model = {"location": City, "specialty": Specialty, "feature": Feature}[key]
        return model.objects.filter(pk=value).values_list("name", flat=True).first() or f"№{value}"
    if key in ("latitude", "longitude"):
        try:
            return format(Decimal(str(value)).normalize(), "f")
        except InvalidOperation:
            pass
    return str(value)


def details(item, user):
    change, school = item.changes, item.institution
    kind = change["kind"]
    original = change.get("before", {})
    current = original
    warning = ""
    if item.status in PENDING:
        if change["id"]:
            obj = records(school, kind).filter(pk=change["id"]).first()
            current = snapshot(obj, EDITORS[kind][1]) if obj else {}
            if current != original:
                warning = "Запись изменилась или удалена после подачи. Одобрение заблокировано."
        if not Membership.objects.filter(user=item.author, institution=school, active=True).exists():
            warning = "Доступ представителя отозван. Одобрение заблокировано."
    fields = []
    values = change["values"]
    for key in EDITORS[kind][1].split():
        proposed = values.get("new_specialty") if key == "specialty" else None
        fields.append(dict(key=key,
            before=display(school, key, original.get(key)) if original else "",
            now=display(school, key, current.get(key)) if current else "",
            after=proposed or display(school, key, values.get(key))))
    return dict(**summary(item), fields=fields, warning=warning, own=user.pk == item.author_id,
                institution=school.pk, fullName=school.name, updated=school.updated_at,
                verified=school.verified_at, website=school.website,
                reviews=list(item.review_set.order_by("pk").values(
                    "author__username", "created_at", "decision", "notes")))


@never_cache
@require_http_methods(["GET", "POST"])
def moderation(request, pk=None, required_role="moderator"):
    if role_for(request.user) != required_role or not request.user.has_perm("catalog.change_proposal"):
        return error("Нет доступа к модерации.", 403)
    items = Proposal.objects.exclude(status="draft").select_related("institution", "author")
    if request.method == "POST":
        if not pk:
            return error("Выберите заявку.")
        try:
            decide(pk, request.user, request.POST.get("decision"), request.POST.get("notes", ""))
        except ValidationError as exc:
            return error(" ".join(exc.messages))
        except (ObjectDoesNotExist, IntegrityError, KeyError):
            return error("Заявка уже обработана или запись недоступна. Обновите очередь.", 409)
        return JsonResponse({"ok": True})
    if pk:
        item = get_object_or_404(items, pk=pk)
        if item.changes.get("kind") not in EDITORS:
            return error("Формат этой заявки не поддерживается.")
        return JsonResponse(dict(csrf=get_token(request), **details(item, request.user)))
    pending = items.filter(status__in=PENDING)
    history = items.exclude(status__in=PENDING)
    query = request.GET
    if query.get("history") == "1":
        rows = history.annotate(decided=Max("review__created_at")).order_by("-decided", "-pk")
    else:
        rows = pending.order_by("pk")
    term = query.get("q", "").strip()[:100]
    if term:
        match = Q(institution__name__icontains=term) | Q(institution__short_name__icontains=term) | Q(author__username__icontains=term)
        if term.lstrip("№").isdecimal() and len(term) < 18:
            match |= Q(pk=int(term.lstrip("№")))
        rows = rows.filter(match)
    if query.get("kind"):
        rows = rows.filter(changes__kind=query["kind"])
    if query.get("status"):
        rows = rows.filter(status=query["status"])
    page = Paginator(rows, 12).get_page(query.get("page"))
    return JsonResponse(dict(pending=pending.count(), history=history.count(),
        rows=[summary(row) for row in page], pages=page.paginator.num_pages, page=page.number))
