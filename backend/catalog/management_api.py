import hashlib
import json
from datetime import timedelta

from django import forms
from django.contrib.admin.models import ADDITION, CHANGE, DELETION, LogEntry
from django.contrib.auth.models import Permission, User
from django.contrib.contenttypes.models import ContentType
from django.contrib.sessions.models import Session
from django.core.exceptions import ObjectDoesNotExist, ValidationError
from django.core.paginator import Paginator
from django.db import IntegrityError, transaction
from django.db.models import Count, Max, Q
from django.db.models.deletion import ProtectedError
from django.http import FileResponse, JsonResponse
from django.middleware.csrf import get_token
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_http_methods

from . import models as m
from .accounts import error
from .office import store_image
from .roles import ADMIN, administrator, assign_admin

# Only explicitly listed fields can be read or changed through the site.
RESOURCES = {
    "users": (User, "first_name last_name", "username first_name last_name email"),
    "schools": (
        m.Institution,
        "name short_name kind city address website description support published",
        "name short_name address",
    ),
    "contacts": (
        m.Contact,
        "institution department phone email hours",
        "institution__name department email",
    ),
    "campuses": (
        m.Building,
        "institution name location address dormitory latitude longitude",
        "institution__name name address",
    ),
    "access": (
        m.Condition,
        "building feature available notes checked_on source",
        "building__address feature__name",
    ),
    "photos": (m.Photo, "building alt", "building__address alt"),
    "specialties": (m.Specialty, "name code field archived", "name code"),
    "programs": (m.Program, "institution specialty buildings", "institution__name specialty__name"),
    "admissions": (
        m.Admission,
        "program mode year requirements",
        "program__specialty__name program__institution__name",
    ),
    "fields": (m.FieldOfStudy, "name", "name"),
    "modes": (m.StudyMode, "name", "name"),
    "types": (m.InstitutionType, "name", "name"),
    "features": (m.Feature, "name description", "name"),
    "regions": (m.Region, "name", "name"),
    "cities": (m.City, "region name", "name"),
    "documents": (
        m.Document,
        "title number adopted url description institutions current",
        "title number",
    ),
    "comments": (m.Comment, "status", "text institution__name author__username"),
    "inquiries": (m.Inquiry, "status", "subject sender_name institution__name"),
    "complaints": (m.Complaint, "status", "reason comment__text"),
    "log": (LogEntry, "", "object_repr change_message user__username"),
}
LOCKED = {"users", "comments", "inquiries", "complaints", "log"}


def stats():
    today = timezone.localdate()
    days = [today - timedelta(days=n) for n in reversed(range(7))]

    def series(model, field):
        from django.db.models.functions import TruncDate

        rows = (
            model.objects.filter(**{field + "__date__gte": days[0]})
            .annotate(day=TruncDate(field))
            .values("day")
            .annotate(n=Count("pk"))
        )
        counts = {r["day"]: r["n"] for r in rows}
        return [counts.get(day, 0) for day in days]

    schools = m.Institution.objects
    return {
        "schools": schools.count(),
        "published": schools.filter(published=True).count(),
        "types": list(
            m.InstitutionType.objects.annotate(total=Count("institution")).values("name", "total")
        ),
        "users": User.objects.count(),
        "specialties": m.Specialty.objects.filter(archived=False).count(),
        "inquiries": m.Inquiry.objects.count(),
        "pending": m.Proposal.objects.filter(status__in=["submitted", "review"]).count(),
        "updated": schools.aggregate(last=Max("updated_at"))["last"],
        "lastAction": LogEntry.objects.aggregate(last=Max("action_time"))["last"],
        "days": days,
        "registrations": series(User, "date_joined"),
        "questions": series(m.Inquiry, "created_at"),
        "decisions": series(m.Review, "created_at"),
    }


def audit(actor, obj, message, action=CHANGE):
    LogEntry.objects.create(
        user=actor,
        content_type=ContentType.objects.get_for_model(obj),
        object_id=str(obj.pk),
        object_repr=str(obj)[:200],
        action_flag=action,
        change_message=message,
    )


def summary(key, obj):
    if key == "users":
        roles = []
        if administrator(obj):
            roles.append("Администратор")
        if obj.has_perm("catalog.change_proposal") and not roles:
            roles.append("Модератор")
        if obj.membership_set.filter(active=True).exists():
            roles.append("Представитель")
        return (
            obj.username,
            " · ".join([obj.email, *roles] if roles else [obj.email, "Абитуриент"]).strip(" ·"),
            "Активен" if obj.is_active else "Ожидает подтверждения" if waiting(obj) else "Заблокирован",
        )
    if key == "schools":
        return obj.name, str(obj.kind), "Опубликовано" if obj.published else "Скрыто"
    if key == "specialties":
        return obj.name, obj.code or "", "Архив" if obj.archived else "Активна"
    if key == "contacts":
        return obj.department, obj.institution.name, obj.phone
    if key == "access":
        return (
            obj.feature.name,
            str(obj.building),
            {True: "Есть", False: "Нет", None: "Нет данных"}[obj.available],
        )
    if key == "photos":
        return obj.alt, str(obj.building), ""
    if key == "admissions":
        return str(obj.program), str(obj.mode), str(obj.year)
    if key == "log":
        return (
            obj.change_message,
            obj.object_repr,
            obj.user.username + " · " + timezone.localtime(obj.action_time).strftime("%d.%m.%Y %H:%M"),
        )
    if key in ("comments", "inquiries", "complaints"):
        text = {"comments": "text", "inquiries": "subject", "complaints": "reason"}[key]
        return getattr(obj, text), obj.author.username, obj.status
    return str(obj), str(obj.institution) if key == "campuses" else "", ""


def waiting(user):
    return hasattr(user, "emailidentity") and user.emailidentity.awaiting_activation


def form_for(key, obj, data=None):
    model, names, _ = RESOURCES[key]
    form = forms.modelform_factory(model, fields=names.split())(data, instance=obj)
    if key == "photos":
        form.fields["building"].required = True
    if key == "users":
        form.fields.update(
            {
                "active": forms.BooleanField(required=False, initial=obj.is_active),
                "admin": forms.BooleanField(required=False, initial=administrator(obj)),
                "moderator": forms.BooleanField(
                    required=False,
                    initial=obj.user_permissions.filter(
                        content_type__app_label="catalog", codename="change_proposal"
                    ).exists(),
                ),
                "schools": forms.ModelMultipleChoiceField(
                    m.Institution.objects.all(),
                    required=False,
                    initial=list(
                        obj.membership_set.filter(active=True).values_list("institution_id", flat=True)
                    ),
                ),
            }
        )
    return form


def schema(form):
    result = []
    for field in form:
        f = field.field
        widget = f.widget
        kind = getattr(widget, "input_type", "text")
        if isinstance(widget, forms.Textarea):
            kind = "textarea"
        if isinstance(f, forms.DateField):
            kind = "date"
        options = []
        if isinstance(widget, forms.Select):
            kind = "multiple" if widget.allow_multiple_selected else "select"
            options = [[str(k), str(v)] for k, v in widget.choices if str(k)]
        value = field.value()
        if isinstance(widget, forms.NullBooleanSelect):
            value = widget.format_value(value)[0]
        elif kind == "checkbox":
            value = bool(value)
        elif kind == "multiple":
            value = [str(v) for v in value or []]
        else:
            value = "" if value is None else str(value)
        result.append(
            {"key": field.name, "type": kind, "value": value, "options": options, "required": f.required}
        )
    return result


def detail(key, obj):
    content = ""
    if key == "users":
        content = (
            f"{obj.username} · {obj.email} · Регистрация {timezone.localtime(obj.date_joined):%d.%m.%Y}"
        )
        if (
            obj.has_perm("catalog.change_proposal")
            and not administrator(obj)
            and not obj.user_permissions.filter(codename="change_proposal").exists()
        ):
            content += " · Модерация назначена группой Django"
    if key == "inquiries":
        content = (
            obj.subject
            + "\n"
            + "\n".join(
                f"{msg.author.username} · {msg.text}"
                for msg in obj.message_set.select_related("author").order_by("pk")
            )
        )
    if key == "comments":
        content = f"{obj.institution} · {obj.text}"
    if key == "complaints":
        content = f"{obj.reason}\n{obj.comment.text}"
    return content


def save_user(user, cleaned):
    if user.is_active and not cleaned["active"]:
        # A later unblock must not revive an existing session.
        for session in Session.objects.filter(expire_date__gt=timezone.now()).iterator():
            if session.get_decoded().get("_auth_user_id") == str(user.pk):
                session.delete()
    if cleaned["admin"] and not administrator(user):
        assign_admin(user)
    elif not cleaned["admin"]:
        user.groups.remove(*user.groups.filter(name=ADMIN))
    permission = Permission.objects.get(content_type__app_label="catalog", codename="change_proposal")
    if cleaned["moderator"]:
        user.user_permissions.add(permission)
    else:
        user.user_permissions.remove(permission)
    schools = cleaned["schools"]
    user.membership_set.exclude(institution__in=schools).update(active=False)
    for school in schools:
        m.Membership.objects.update_or_create(user=user, institution=school, defaults={"active": True})
    user.is_active = cleaned["active"]
    user.save(update_fields=["is_active"])


def version(fields):
    return hashlib.sha256(
        json.dumps({f["key"]: f["value"] for f in fields}, sort_keys=True).encode()
    ).hexdigest()


@transaction.atomic
def record(request, key, pk, rows):
    if key == "log" or (not pk and key in LOCKED):
        return error("Действие недоступно.", 403)
    obj = rows.select_for_update().get(pk=pk) if pk else rows.model()
    locked = key == "users" and (
        obj.pk == request.user.pk or obj.is_superuser or obj.is_staff or waiting(obj)
    )
    fields = schema(form_for(key, obj))
    if request.method == "GET":
        return JsonResponse(
            {
                "fields": fields,
                "version": version(fields),
                "locked": locked,
                "content": detail(key, obj),
                "csrf": get_token(request),
            }
        )
    if locked:
        return error("Редактирование этой учётной записи недоступно.", 403)
    data = request.POST
    if pk and data.get("version") != version(fields):
        return error("Запись изменилась. Откройте её заново.", 409)
    if data.get("action") == "delete":
        if not pk or key in LOCKED:
            return error("Удаление недоступно.", 403)
        if key == "campuses" and obj.institution.published and obj.institution.building_set.count() == 1:
            return error("Сначала скройте учреждение или добавьте ещё один корпус.")
        audit(request.user, obj, "Удаление · " + key, DELETION)
        obj.delete()
        return JsonResponse({"ok": True})
    form = form_for(key, obj, data)
    if not form.is_valid():
        return error(" ".join(str(msg) for errors in form.errors.values() for msg in errors))
    if key == "campuses" and pk and "institution" in form.changed_data:
        return error("Нельзя перенести корпус вместе с данными другого учреждения.")
    if (
        key == "programs"
        and form.cleaned_data["buildings"].exclude(institution=obj.institution).exists()
    ):
        return error("Выберите корпуса этого учреждения.")
    if key == "schools" and obj.published and (not pk or not obj.building_set.exists()):
        return error("Сохраните учреждение скрытым и добавьте корпус перед публикацией.")
    if key == "photos" and (not pk or request.FILES.get("image")):
        obj.file.name = store_image(request.FILES.get("image"))
    obj.full_clean(exclude=["password"] if key == "users" else None)
    if key == "users":
        # Save only editable fields; auth state and credentials stay outside the form.
        obj.save(update_fields=["first_name", "last_name"])
        save_user(obj, form.cleaned_data)
    else:
        form.save()
    audit(
        request.user,
        obj,
        ("Изменение" if pk else "Создание") + " · " + key + " · " + ", ".join(form.changed_data),
        CHANGE if pk else ADDITION,
    )
    return JsonResponse({"ok": True, "id": obj.pk})


@never_cache
@require_http_methods(["GET", "POST"])
def manage(request, key, pk=None):
    if not administrator(request.user):
        return error("Требуются права администратора.", 403)
    try:
        if key == "stats":
            return JsonResponse(stats())
        if key == "image" and pk and request.method == "GET":
            photo = m.Photo.objects.get(pk=pk, building__isnull=False)
            return FileResponse(photo.file.open(), content_type="image/jpeg")
        if key == "excel":
            from .spreadsheet import exchange

            return exchange(request)
        model, _, search = RESOURCES[key]
        rows = model.objects.all()
        if key == "photos":
            rows = rows.filter(building__isnull=False)
        if pk is not None:
            return record(request, key, pk, rows)
        if request.method != "GET":
            return error("Выберите запись.")
        term = request.GET.get("q", "").strip()[:120]
        if term:
            query = Q()
            for column in search.split():
                query |= Q(**{column + "__icontains": term})
            rows = rows.filter(query)
        page = Paginator(rows.order_by("-pk"), 20).get_page(request.GET.get("page"))
        return JsonResponse(
            {
                "count": page.paginator.count,
                "pages": page.paginator.num_pages,
                "page": page.number,
                "canAdd": key not in LOCKED,
                "rows": [{"id": o.pk, "labels": summary(key, o)} for o in page],
            }
        )
    except ProtectedError:
        return error("Запись используется. Сначала уберите связи или отправьте её в архив.", 409)
    except ValidationError as exc:
        return error(" ".join(exc.messages))
    except (ObjectDoesNotExist, IntegrityError, ValueError, KeyError, OverflowError):
        return error("Проверьте данные, связи и уникальность записи.", 409)
