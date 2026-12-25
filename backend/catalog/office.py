from .roles import role_for
from io import BytesIO
from uuid import uuid4

from django import forms
from django.core.exceptions import ValidationError, ObjectDoesNotExist
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.db import transaction, IntegrityError
from django.http import FileResponse, JsonResponse
from django.middleware.csrf import get_token
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_http_methods
from PIL import Image, ImageOps

from .accounts import error
from .models import (Institution, Membership, Contact, Building, Program, Specialty,
                     Condition, City, Feature, Photo, Inquiry, Proposal, Review, Change)

# Only these attributes can enter the moderation queue.
EDITORS = {
    "school": (Institution, "description support address website"),
    "contact": (Contact, "department phone email hours"),
    "campus": (Building, "name location address latitude longitude dormitory"),
    "access": (Condition, "building feature available notes source checked_on"),
    "program": (Program, "specialty buildings"),
    "photo": (Photo, "building alt"),
}


def records(school, kind):
    model, fields = EDITORS[kind]
    if kind == "school":
        return Institution.objects.filter(pk=school.pk)
    if kind in ("access", "photo"):
        return model.objects.filter(building__institution=school)
    return model.objects.filter(institution=school)


def snapshot(obj, fields):
    values = {}
    for key in fields.split():
        field = obj._meta.get_field(key)
        if field.many_to_many:
            values[key] = sorted(getattr(obj, key).values_list("pk", flat=True))
        else:
            value = field.value_from_object(obj)
            values[key] = value if isinstance(value, (bool, int)) or value is None else str(value)
    return dict(id=obj.pk, **values)


def validate(school, change, approval=False):
    kind = change["kind"]
    model, fields = EDITORS[kind]
    pk = change["id"]
    if kind == "school" and not pk or kind == "photo" and pk:
        raise ValidationError("Недопустимая операция.")
    if pk:
        obj = records(school, kind).select_for_update().get(pk=pk)
        current = snapshot(obj, fields)
        if approval and current != change["before"]:
            raise ValidationError("Запись изменилась после отправки заявки.")
        change["before"] = current
    else:
        obj = model()
        if kind in ("contact", "campus", "program"):
            obj.institution = school
    new_specialty = kind == "program" and change["values"].get("new_specialty")
    if new_specialty:
        specialty = Specialty(name=new_specialty)
        specialty.full_clean()
        if approval:
            specialty.save()
        obj.specialty = specialty
        fields = "buildings"
    form = forms.modelform_factory(model, fields=fields.split())(change["values"], instance=obj)
    for name in ("building", "buildings"):
        if name in form.fields:
            form.fields[name].queryset = school.building_set.all()
            form.fields[name].required = name == "building"
    if kind == "program" and not new_specialty:
        form.fields["specialty"].queryset = Specialty.objects.filter(archived=False)
    if kind == "access":
        form.fields["available"] = forms.TypedChoiceField(
            choices=[("yes", "Да"), ("no", "Нет"), ("unknown", "Нет данных")],
            coerce={"yes": True, "no": False, "unknown": None}.get)
    if not form.is_valid():
        raise ValidationError([str(e) for errors in form.errors.values() for e in errors])
    if kind == "school" and obj.website and not obj.website.startswith(("https://", "http://")):
        raise ValidationError("Укажите HTTP или HTTPS адрес.")
    if kind == "photo":
        if approval:
            obj.file.name = change["image"]
    elif not new_specialty or approval:
        obj.full_clean()
    return form


def store_image(upload):
    if not upload or upload.size > 5 * 1024**2:
        raise ValidationError("Выберите фотографию до 5 МБ.")
    try:
        with Image.open(upload, formats=["JPEG", "PNG", "WEBP"]) as image:
            if image.width * image.height > 20000000:
                raise ValidationError("Максимум 20 мегапикселей.")
            image.thumbnail((2000, 2000))
            output = BytesIO()
            ImageOps.exif_transpose(image).convert("RGB").save(output, "JPEG", quality=88)
    except (OSError, ValueError, Image.DecompressionBombError):
        raise ValidationError("Нужна фотография JPEG, PNG или WebP.")
    return default_storage.save(f"photos/{uuid4().hex}.jpg", ContentFile(output.getvalue()))


@transaction.atomic
def decide(pk, moderator, decision, notes=""):
    item = Proposal.objects.select_for_update().get(pk=pk, status__in=["submitted", "review"])
    if (not moderator.has_perm("catalog.change_proposal") or
            item.author_id == moderator.pk or decision not in ("approved", "revision", "rejected")):
        raise ValidationError("Недопустимое решение.")
    notes = notes.strip()
    if decision != "approved" and not notes:
        raise ValidationError("Укажите причину решения для представителя.")
    if len(notes) > 2000:
        raise ValidationError("Комментарий не должен превышать 2000 символов.")
    if decision == "approved":
        Membership.objects.select_for_update().get(user=item.author, institution=item.institution, active=True)
        school = Institution.objects.select_for_update().get(pk=item.institution_id)
        kind = item.changes["kind"]
        if kind == "photo" and not default_storage.exists(item.changes["image"]):
            raise ValidationError("Фотография недоступна.")
        obj = validate(school, item.changes, True).save()
        Change.objects.create(institution=school, proposal=item, author=moderator,
                              entity=kind, object_id=obj.pk, before=item.changes.get("before"),
                              after=snapshot(obj, EDITORS[kind][1]))
        Institution.objects.filter(pk=school.pk).update(updated_at=timezone.now())
    Review.objects.create(proposal=item, author=moderator, decision=decision, notes=notes)
    item.status = decision
    item.save(update_fields=["status"])


def submit(request, school):
    data = request.POST
    if data.get("action") == "reviewReply":
        parent = school.comment_set.select_for_update().get(
            pk=int(data["review"]), parent=None, status="published")
        text = data.get("text", "").strip()
        signature = data.get("signature", "").strip()
        if not 1 <= len(signature) <= 80 or not 1 <= len(text) <= 3000:
            raise ValidationError("Укажите подпись и ответ до 3000 символов.")
        if school.comment_set.filter(parent=parent, status__in=["pending","published"]).exists():
            raise ValidationError("На этот отзыв уже ответили.")
        school.comment_set.create(parent=parent, author=request.user, text=text, signature=signature)
        return
    if data.get("action") == "reply":
        inquiry = school.inquiry_set.select_for_update().get(pk=int(data["thread"]))
        status = data["status"]
        text = data.get("text", "").strip()
        if inquiry.status == "closed" or status not in ("processing", "clarification", "answered", "closed"):
            raise ValidationError("Нельзя изменить статус.")
        if len(text) > 5000 or (not text and status in ("answered", "clarification")):
            raise ValidationError("Введите ответ до 5000 символов.")
        if text:
            inquiry.message_set.create(author=request.user, text=text)
        inquiry.status = status
        inquiry.save(update_fields=["status"])
        return
    kind = data["kind"]
    values = {key: data.getlist(key) if key == "buildings" else data.get(key, "")
              for key in EDITORS[kind][1].split()}
    if kind == "program" and data.get("new_specialty", "").strip():
        if values["specialty"]:
            raise ValidationError("Выберите специальность из списка или укажите новую.")
        values["new_specialty"] = data["new_specialty"].strip()
    change = dict(kind=kind, id=int(data.get("id") or 0), values=values)
    if data.get("revision"):
        previous = school.proposal_set.select_for_update().get(
            pk=int(data["revision"]), author=request.user, status="revision")
        if (previous.changes["kind"] != kind or previous.changes["id"] != change["id"]
                or school.proposal_set.filter(changes__revision=previous.pk).exists()):
            raise ValidationError("Проверьте исходную заявку. Возможно, исправления уже отправлены.")
        change["revision"] = previous.pk
    validate(school, change)
    if kind == "photo":
        change["image"] = store_image(request.FILES.get("image"))
    school.proposal_set.create(author=request.user, changes=change, status="submitted")


@never_cache
@require_http_methods(["GET", "POST"])
def office(request, pk):
    if role_for(request.user) != "representative":
        return error("Войдите в кабинет.", 403)
    try:
        with transaction.atomic():
            membership = Membership.objects.select_for_update().get(
                user=request.user, active=True, institution_id=pk)
            school = membership.institution
            if request.method == "POST":
                submit(request, school)
    except Membership.DoesNotExist:
        return error("Нет доступа к учреждению.", 403)
    except ValidationError as exc:
        return error(" ".join(exc.messages))
    except (KeyError, ValueError, ObjectDoesNotExist, IntegrityError, OverflowError):
        return error("Проверьте выбранную запись и обновите страницу.")
    from .views import public_reviews
    return JsonResponse({
        "reviews": public_reviews(school, office=True),
        "csrf": get_token(request),
        "rows": {k: [snapshot(obj, fields) for obj in records(school, k).order_by("pk")]
                 for k, (_, fields) in EDITORS.items()},
        "cities": list(City.objects.values("id", "name")),
        "features": list(Feature.objects.values("id", "name")),
        "specialties": list(Specialty.objects.filter(archived=False).order_by("name").values("id", "name")),
        "threads": [dict(id=q.pk, subject=q.subject, sender=q.sender_name, status=q.status,
                         messages=list(q.message_set.order_by("pk").values("author_id", "text", "created_at")),
                         applicant=q.author_id)
                    for q in school.inquiry_set.order_by("-created_at")],
        "history": [dict(id=p.pk, kind=p.changes.get("kind"), status=p.status, date=p.created_at,
                         target=p.changes.get("id"), revision=p.changes.get("revision"),
                         values=p.changes.get("values"), notes=list(p.review_set.values_list("notes", flat=True)))
                    for p in school.proposal_set.filter(author=request.user).order_by("-pk")]
    })


def photo(request, pk):
    obj = get_object_or_404(Photo, pk=pk, building__institution__published=True)
    return FileResponse(obj.file.open(), content_type="image/jpeg")


@never_cache
def preview(request, pk):
    if not request.user.has_perm("catalog.change_proposal"):
        return error("Нет доступа.", 403)
    item = get_object_or_404(Proposal, pk=pk, changes__kind="photo")
    return FileResponse(default_storage.open(item.changes["image"]), content_type="image/jpeg")
