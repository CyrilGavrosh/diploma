from django import forms
from django.contrib.auth.forms import UsernameField
from django.contrib.auth.models import User
from django.contrib.sessions.models import Session
from django.core.exceptions import ValidationError
from django.utils import timezone

from . import mailflows
from .models import EmailIdentity, EmailLink


class Invitation(forms.ModelForm):
    username = UsernameField(max_length=150)
    email = forms.EmailField(max_length=254)

    class Meta:
        model = User
        fields = ("username", "email", "first_name", "last_name")

    def clean_username(self):
        username = self.cleaned_data["username"]
        if User.objects.filter(username__iexact=username).exists():
            raise ValidationError("Этот логин уже занят.")
        return username

    def clean_email(self):
        email = self.cleaned_data["email"].lower()
        if (
            User.objects.filter(email__iexact=email).exists()
            or EmailIdentity.objects.filter(verified=email).exists()
        ):
            raise ValidationError("Этот адрес уже связан с аккаунтом.")
        return email


def invited(user):
    return (
        not user.is_active
        and not user.has_usable_password()
        and hasattr(user, "emailidentity")
        and not user.emailidentity.verified
    )


def status(user):
    if user.is_active:
        return "Активен"
    if invited(user):
        if not user.emailidentity.awaiting_activation:
            return "Приглашение отозвано"
        if not EmailLink.objects.filter(
            user=user, purpose="invite", expires__gt=timezone.now()
        ).exists():
            return "Приглашение истекло"
        return "Приглашён"
    if hasattr(user, "emailidentity") and user.emailidentity.awaiting_activation:
        return "Ожидает подтверждения"
    return "Заблокирован"


def actions(user):
    if invited(user):
        return ["reinvite"] + (["revoke"] if user.emailidentity.awaiting_activation else [])
    if not user.is_active:
        return ["unblock"]
    available = ["block", "logout_all"]
    if (
        user.has_usable_password()
        and user.email
        and hasattr(user, "emailidentity")
        and user.emailidentity.verified == user.email.lower()
    ):
        available.append("reset")
    return available


def end_sessions(user):
    for session in Session.objects.filter(expire_date__gt=timezone.now()).iterator():
        if session.get_decoded().get("_auth_user_id") == str(user.pk):
            session.delete()


def invite(user):
    if mailflows.limited("admin-invite", user.email, 3, 900):
        raise ValidationError("Слишком много приглашений. Повторите через 15 минут.")
    mailflows.issue(user, "invite", user.email)


def apply_action(user, action):
    if action not in actions(user):
        raise ValidationError("Действие недоступно. Обновите карточку пользователя.")
    if action in ("reinvite", "revoke"):
        identity = user.emailidentity
        identity.awaiting_activation = action == "reinvite"
        identity.save(update_fields=["awaiting_activation"])
        EmailLink.objects.filter(user=user).delete()
        if action == "reinvite":
            invite(user)
            return "Новое приглашение поставлено в очередь отправки."
        return "Приглашение отозвано."
    if action == "reset":
        if mailflows.limited("reset", user.email.lower(), 3, 900):
            raise ValidationError("Повторите через 15 минут.")
        mailflows.issue(user, "reset", user.email.lower())
        return "Письмо для смены пароля поставлено в очередь отправки."
    end_sessions(user)
    if action == "logout_all":
        return "Все сеансы завершены."
    EmailLink.objects.filter(user=user).delete()
    user.is_active = action == "unblock"
    user.save(update_fields=["is_active"])
    return "Доступ восстановлен." if user.is_active else "Доступ заблокирован. Все сеансы завершены."
