from .roles import role_for
from django import forms
from django.contrib.auth import login, logout, update_session_auth_hash
from django.contrib.auth.forms import AuthenticationForm, PasswordChangeForm, UserCreationForm
from django.contrib.auth.models import Group, User
from django.core.cache import cache
from django.db import IntegrityError, transaction
from django.http import JsonResponse
from django.middleware.csrf import get_token
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_protect
from django.views.decorators.debug import sensitive_post_parameters
from django.views.decorators.http import require_http_methods

from . import mailflows as flow
from .models import EmailIdentity, Comment, Favorite, Feature, Inquiry, Institution, Message, Preferences


class DisplaySettings(forms.ModelForm):
    font_percent = forms.TypedChoiceField(choices=[(n,n) for n in (100,125,150,175,200)],coerce=int)
    interface_percent = forms.TypedChoiceField(choices=[(n,n) for n in (100,125,150)],coerce=int)

    class Meta:
        model = Preferences
        fields = ("theme","font_percent","interface_percent","spacious","underline_links","reduce_motion")


class Registration(UserCreationForm):
    email = forms.EmailField(max_length=254)
    first_name = forms.CharField(max_length=100)

    class Meta(UserCreationForm.Meta):
        fields = ("username", "email", "first_name")


class Profile(forms.ModelForm):
    first_name = forms.CharField(max_length=100)
    email = forms.EmailField(max_length=254)
    needs = forms.ModelMultipleChoiceField(Feature.objects.all(), required=False)

    class Meta:
        model = User
        fields = ("first_name", "last_name", "email")


def error(message, status=400):
    return JsonResponse({"error": message}, status=status)


def csrf_error(request, reason=""):
    return error("Сессия изменилась. Обновите страницу и повторите действие.", 403)


def snapshot(request):
    result = {"localMail": flow.local_mail(), "csrf": get_token(request), "user": None}
    user = request.user
    if not user.is_authenticated:
        return JsonResponse(result)
    role = role_for(user)
    prefs = Preferences.objects.get_or_create(user=user)[0]
    comments = Comment.objects.filter(author=user, parent=None).exclude(status="deleted").order_by("-created_at")
    reviews = list(comments.values("id", "institution__name", "text", "status", "created_at")) if role == "applicant" else []
    threads = {row["id"]: row.setdefault("replies", []) for row in reviews}
    if threads:
        for reply in Comment.objects.filter(parent_id__in=threads, status="published", parent__status="published",
                institution__published=True).values("parent_id", "signature", "text", "created_at", "id").order_by("created_at"):
            threads[reply.pop("parent_id")].append(reply)
    inquiries = Inquiry.objects.filter(author=user).select_related("institution").prefetch_related(
        "message_set").order_by("-created_at")
    result["user"] = {
        "role": role,
        "administrator": role == "admin",
        "moderator": role == "moderator",
        "schools": list(user.membership_set.filter(active=True).values("institution_id", "institution__name", "institution__short_name")) if role == "representative" else [],
        "verified": bool(user.email and EmailIdentity.objects.filter(user=user, verified=user.email.lower()).exists()),
        "id": user.pk, "username": user.username, "first_name": user.first_name,
        "last_name": user.last_name, "email": user.email,
        "favorites": list(Favorite.objects.filter(user=user, institution__published=True)
                          .values_list("institution_id", flat=True)) if role == "applicant" else [],
        "needs": list(prefs.needs.values_list("name", flat=True)) if role == "applicant" and prefs.consent_at else [],
        "display": {key: getattr(prefs,key) for key in DisplaySettings.Meta.fields},
        "comments": reviews,
        "inquiries": [{
            "id": item.pk, "name": item.institution.name, "subject": item.subject,
            "status": item.status, "created_at": item.created_at,
            "messages": [{"mine": msg.author_id == user.pk, "text": msg.text, "date": msg.created_at}
                         for msg in sorted(item.message_set.all(), key=lambda msg: msg.pk)]
        } for item in inquiries] if role == "applicant" else [],
    }
    return JsonResponse(result)


def invalid(form):
    return error(" ".join(str(msg) for field in form.errors.values() for msg in field))


@never_cache
@sensitive_post_parameters()
@require_http_methods(["GET", "POST"])
@csrf_protect
def account(request):
    if request.method == "GET":
        return snapshot(request)
    data = request.POST
    action = data.get("action")
    user = request.user
    if action in ("forgot", "resend", "verify", "reset", "invite", "verify_profile"):
        if flow.limited("ip", request.META.get("REMOTE_ADDR", ""), 30, 600):
            return error("Слишком много запросов. Повторите позже.", 429)
        if action in ("forgot", "resend"):
            try:
                email = forms.EmailField(max_length=254).clean(data.get("email", "")).lower()
            except forms.ValidationError:
                return error("Проверьте адрес электронной почты.")
            flow.request_mail(email, "reset" if action == "forgot" else "verify")
        elif action == "verify_profile":
            if not user.is_authenticated or not user.email:
                return error("Укажите почту в профиле.")
            email = user.email.lower()
            if not flow.limited("verify", email, 3, 900):
                EmailIdentity.objects.get_or_create(user=user)
                flow.issue(user, "verify", email)
        else:
            try:
                failure = flow.consume(data, action)
            except IntegrityError:
                failure = flow.INVALID
            if failure:
                return error(failure)
            if action == "reset" and user.is_authenticated:
                logout(request)
        return snapshot(request)
    if action in ("login", "register"):
        if user.is_authenticated:
            return error("Вы уже вошли. Обновите страницу.", 409)
        key = f"auth:{request.META.get('REMOTE_ADDR')}:{action}"
        cache.add(key, 0, timeout=300)
        if cache.incr(key) > 15:
            return error("Слишком много попыток. Попробуйте через пять минут.", 429)
        if action == "register":
            form = Registration(data)
            if not form.is_valid():
                return invalid(form)
            try:
                with transaction.atomic():
                    email = form.cleaned_data["email"].lower()
                    if User.objects.filter(email__iexact=email).exists():
                        return snapshot(request)
                    user = form.save(commit=False)
                    user.email = email
                    user.is_active = False
                    user.save()
                    EmailIdentity.objects.create(user=user, awaiting_activation=True)
                    flow.issue(user, "verify", email)
                    user.groups.add(Group.objects.get_or_create(name="Абитуриент")[0])
            except IntegrityError:
                return error("Выберите другой логин.")
            return snapshot(request)
        else:
            form = AuthenticationForm(request, data=data)
            if not form.is_valid():
                return error("Проверьте логин и пароль.")
            user = form.get_user()
            cache.delete(key)
        login(request, user)
    elif not user.is_authenticated:
        return error("Войдите в аккаунт.", 401)
    elif action == "logout":
        logout(request)
    elif action == "password":
        form = PasswordChangeForm(user, data)
        if not form.is_valid():
            return invalid(form)
        form.save()
        update_session_auth_hash(request, user)
    elif action not in ("contrast","display") and role_for(user) != "applicant":
        return error("Действие доступно только абитуриентам.", 403)
    elif action == "profile":
        original = user.email
        form = Profile(data, instance=user)
        if not form.is_valid():
            return invalid(form)
        needs = form.cleaned_data["needs"]
        if needs and not data.get("consent") == "yes":
            return error("Подтвердите согласие или снимите выбранные условия.")
        with transaction.atomic():
            target = form.cleaned_data["email"].lower()
            user.email = original
            if target != original.lower():
                if not user.check_password(data.get("current_password", "")):
                    return error("Для изменения почты укажите текущий пароль.")
                if flow.limited("change", str(user.pk), 3, 900):
                    return error("Повторите попытку через 15 минут.", 429)
                if not User.objects.filter(email__iexact=target).exists():
                    EmailIdentity.objects.get_or_create(user=user)
                    flow.issue(user, "verify", target)
            user.save(update_fields=["first_name", "last_name"])
            prefs = Preferences.objects.get_or_create(user=user)[0]
            prefs.needs.set(needs)
            prefs.consent_at = timezone.now() if needs else None
            prefs.save()
    elif action == "display":
        form = DisplaySettings(data, instance=Preferences.objects.get_or_create(user=user)[0])
        if not form.is_valid():
            return invalid(form)
        form.save()
    elif action == "contrast":
        Preferences.objects.update_or_create(user=user, defaults={"theme": "contrast" if data.get("value")=="yes" else "standard"})
    elif action in ("favorite", "inquiry", "comment"):
        pk = data.get("institution", "")
        school = Institution.objects.filter(pk=int(pk), published=True).first() if pk.isdecimal() and len(pk)<18 else None
        if not school:
            return error("Учреждение недоступно.", 404)
        if action == "favorite":
            if data.get("value") == "yes":
                Favorite.objects.get_or_create(user=user, institution=school)
            else:
                Favorite.objects.filter(user=user, institution=school).delete()
        else:
            body = data.get("text", "").strip()
            if not 1 <= len(body) <= 3000:
                return error("Введите текст до 3000 символов.")
            if action == "comment":
                Comment.objects.create(author=user, institution=school, text=body)
            else:
                subject = data.get("subject", "").strip()
                if not 1 <= len(subject) <= 200:
                    return error("Укажите тему обращения до 200 символов.")
                with transaction.atomic():
                    inquiry = Inquiry.objects.create(author=user, institution=school, subject=subject,
                        sender_name=user.first_name or user.username, email=user.email)
                    Message.objects.create(author=user, inquiry=inquiry, text=body)
    elif action in ("edit", "delete"):
        pk = data.get("id", "")
        comment = Comment.objects.filter(author=user, parent=None, pk=int(pk)).exclude(status="deleted").first() if pk.isdecimal() and len(pk)<18 else None
        if not comment:
            return error("Комментарий не найден.", 404)
        body = data.get("text", "").strip()
        if action == "edit" and not 1 <= len(body) <= 3000:
            return error("Введите текст до 3000 символов.")
        comment.text = body if action == "edit" else ""
        comment.status = "pending" if action == "edit" else "deleted"
        comment.save()
    elif action == "import":
        ids = [int(x) for x in data.getlist("ids") if x.isdecimal() and len(x)<18]
        Favorite.objects.bulk_create([Favorite(user=user, institution=s) for s in
            Institution.objects.filter(pk__in=ids, published=True)], ignore_conflicts=True)
    else:
        return error("Неизвестное действие.")
    return snapshot(request)
