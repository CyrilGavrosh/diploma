import hashlib
import json
from datetime import timedelta

from django import forms
from django.contrib.admin.models import ADDITION, CHANGE, DELETION, LogEntry
from django.contrib.auth.models import Permission, User
from django.contrib.contenttypes.models import ContentType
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
from . import user_access as access
from .accounts import error
from .office import store_image
from .roles import ADMIN, ROLES, administrator, assign_admin, role_for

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
        "program mode year months profiles requirements",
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
        roles = [ROLES[role_for(obj)]]
        return (
            obj.username,
            " · ".join([obj.email, *roles] if roles else [obj.email, "Абитуриент"]).strip(" ·"),
            access.status(obj),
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
        if not obj.pk:
            form = access.Invitation(data, instance=obj)
        form.fields.update(
            {
                "active": forms.BooleanField(required=False, initial=obj.is_active),
                "role": forms.ChoiceField(
                    choices=list(ROLES.items()), initial=role_for(obj) if obj.pk else "applicant"
                ),
                "schools": forms.ModelMultipleChoiceField(
                    m.Institution.objects.all(),
                    required=False,
                    initial=list(
                        obj.membership_set.filter(active=True).values_list("institution_id", flat=True)
                    )
                    if obj.pk
                    else [],
                ),
            }
        )
    if key == "users" and not obj.pk:
        del form.fields["active"]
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
        if obj.parent_id:
            content = f"{obj.institution} · Отзыв «{obj.parent.text}»\nОтвет от {obj.signature} · {obj.text}"
    if key == "complaints":
        content = f"{obj.reason}\n{obj.comment.text}"
    return content


def save_user(user, cleaned):
    if user.is_active and not cleaned["active"]:
        access.end_sessions(user)
        m.EmailLink.objects.filter(user=user).delete()
    role = cleaned["role"]
    if (role == "representative") != bool(cleaned["schools"]):
        raise ValidationError("Учреждения нужно выбрать только для представителя.")
    if role == "admin":
        assign_admin(user)
    else:
        user.groups.remove(*user.groups.filter(name=ADMIN))
    permission = Permission.objects.get(content_type__app_label="catalog", codename="change_proposal")
    if role == "moderator":
        user.user_permissions.add(permission)
    else:
        user.user_permissions.remove(permission)
    schools = cleaned["schools"]
    user.membership_set.exclude(institution__in=schools).update(active=False)
    for school in schools:
        m.Membership.objects.update_or_create(user=user, institution=school, defaults={"active": True})
    user.is_active = cleaned["active"]
    user.save(update_fields=["is_active"])
    if role_for(User.objects.get(pk=user.pk)) != role:
        raise ValidationError("Роль конфликтует с разрешениями группы Django.")


def version(fields):
    return hashlib.sha256(
        json.dumps({f["key"]: f["value"] for f in fields}, sort_keys=True).encode()
    ).hexdigest()


@transaction.atomic
def record(request, key, pk, rows):
    if key == "log" or (not pk and key in LOCKED and key != "users"):
        return error("Действие недоступно.", 403)
    obj = rows.select_for_update().get(pk=pk) if pk else rows.model()
    locked = key == "users" and (
        obj.pk == request.user.pk or obj.is_superuser or obj.is_staff or waiting(obj)
    )
    protected = key == "users" and (obj.pk == request.user.pk or obj.is_superuser or obj.is_staff)
    invitation = key == "users" and pk and access.invited(obj)
    fields = schema(form_for(key, obj))
    if invitation:
        locked = True
    if key == "users" and pk:
        fields_version = version(fields) + ":" + access.status(obj)
    else:
        fields_version = version(fields)
    if request.method == "GET":
        return JsonResponse(
            {
                "fields": fields,
                "version": fields_version,
                "locked": locked,
                "content": detail(key, obj) if pk else "",
                "access": {
                    "status": access.status(obj),
                    "actions": [] if protected or (locked and not invitation) else access.actions(obj),
                    "lastLogin": obj.last_login,
                    "role": ROLES[role_for(obj)],
                    "verified": bool(
                        obj.email
                        and hasattr(obj, "emailidentity")
                        and obj.emailidentity.verified == obj.email.lower()
                    ),
                }
                if key == "users" and pk
                else None,
                "csrf": get_token(request),
            }
        )
    data = request.POST
    if protected or (locked and not invitation):
        return error("Редактирование этой учётной записи недоступно.", 403)
    if pk and data.get("version") != fields_version:
        return error("Запись изменилась. Откройте её заново.", 409)
    if key == "users" and pk and data.get("action"):
        message = access.apply_action(obj, data["action"])
        audit(request.user, obj, message)
        return JsonResponse({"ok": True, "message": message})
    if locked:
        return error("Дождитесь активации приглашения.", 403)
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
    if key == "users" and not pk:
        obj.set_unusable_password()
        obj.is_active = False
        obj.save()
        m.EmailIdentity.objects.create(user=obj, awaiting_activation=True)
        save_user(obj, {**form.cleaned_data, "active": False})
        access.invite(obj)
        audit(request.user, obj, "Приглашение · " + ROLES[form.cleaned_data["role"]], ADDITION)
        return JsonResponse(
            {
                "ok": True,
                "id": obj.pk,
                "message": "Аккаунт создан. Приглашение поставлено в очередь отправки.",
            }
        )
    obj.full_clean(exclude=["password"] if key == "users" else None)
    if key == "users":
        # Save only editable fields; auth state and credentials stay outside the form.
        obj.save(update_fields=["first_name", "last_name"])
        before = role_for(obj)
        if before != form.cleaned_data["role"] or "schools" in form.changed_data:
            access.end_sessions(obj)
        save_user(obj, form.cleaned_data)
        audit(
            request.user,
            obj,
            f"Пользователь · {ROLES[before]} → {ROLES[form.cleaned_data['role']]} · {access.status(obj)}",
        )
        return JsonResponse({"ok": True, "id": obj.pk})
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
                "canAdd": key == "users" or key not in LOCKED,
                "rows": [{"id": o.pk, "labels": summary(key, o)} for o in page],
            }
        )
    except ProtectedError:
        return error("Запись используется. Сначала уберите связи или отправьте её в архив.", 409)
    except ValidationError as exc:
        return error(" ".join(exc.messages))
    except (ObjectDoesNotExist, IntegrityError, ValueError, KeyError, OverflowError):
        return error("Проверьте данные, связи и уникальность записи.", 409)
