import hashlib
import logging
import secrets
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.forms import SetPasswordForm
from django.contrib.auth.models import User
from django.core.cache import cache
from django.core.mail import EmailMultiAlternatives
from .smtp import SecureSMTP
from django.db import transaction
from django.utils import timezone
from django.utils.crypto import salted_hmac
from django.utils.html import format_html

from .models import EmailIdentity, EmailLink

GMAIL = settings.BASE_DIR.parent / ".local" / "gmail"
POOL = ThreadPoolExecutor(max_workers=2)
INVALID = "Ссылка недействительна или устарела. Запросите новое письмо."
TITLES = {"invite": "Приглашение в «Шанс»", "verify": "Подтвердите адрес почты", "reset": "Восстановление пароля",
          "changed": "Пароль изменён", "address": "Адрес почты изменён"}


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def binding(user):
    return salted_hmac("chance.mail", f"{user.pk}:{user.email}:{user.password}:{user.is_active}",
                       algorithm="sha256").hexdigest()


def limited(scope, value, limit, seconds):
    key = f"mail:{scope}:{digest(value)}"
    cache.add(key, 0, timeout=seconds)
    return cache.incr(key) > limit


def local_mail():
    return "filebased" in settings.EMAIL_BACKEND and not GMAIL.exists()


def deliver(target, purpose, link, username=""):
    try:
        sender = settings.DEFAULT_FROM_EMAIL
        connection = None
        if GMAIL.exists() and not settings.EMAIL_HOST and "locmem" not in settings.EMAIL_BACKEND:
            from keyring.backends.macOS import Keyring
            email = GMAIL.read_text().strip()
            secret = Keyring().get_password("by.chance.diploma.smtp", email)
            if not secret:
                raise RuntimeError("Missing Gmail credential")
            connection = SecureSMTP(host="smtp.gmail.com", port=465, use_ssl=True, use_tls=False,
                                      username=email, password=secret, timeout=15)
            sender = f"Шанс <{email}>"
        title = TITLES[purpose]
        message = {
            "invite": f"Администратор создал для вас аккаунт. Ваш логин — {username}. Создайте пароль в течение 24 часов. Если вы не ждали приглашения, проигнорируйте письмо.",
            "verify": "Подтвердите адрес в течение 24 часов. На сайте введите пароль аккаунта «Шанс». Если вы не запрашивали письмо, проигнорируйте его.",
            "reset": "Установите новый пароль в течение 30 минут. Если вы не запрашивали сброс, ничего делать не нужно.",
            "changed": "Пароль вашего аккаунта изменён. Если это сделали не вы, восстановите доступ через сайт «Шанс».",
            "address": "В вашем аккаунте изменён адрес почты. Если вы этого не делали, обратитесь к администратору.",
        }[purpose]
        button = format_html('<a style="display:inline-block;background:#5246df;color:white;padding:14px 20px;border-radius:12px;text-decoration:none" href="{}">{}</a>',
                             link, "Подтвердить почту" if purpose == "verify" else "Создать пароль") if link else ""
        mail = EmailMultiAlternatives(f"Шанс · {title}", f"{title}\n\n{message}\n\n{link}", sender,
                                      [target], connection=connection)
        mail.attach_alternative(format_html(
            '<div style="background:#f3f2ff;padding:32px;font:16px/1.6 Arial;color:#191a3e">'
            '<div style="max-width:500px;background:white;padding:28px;border-radius:20px;margin:auto">'
            '<b style="color:#5246df;font-size:24px">Шанс</b><h2>{}</h2><p>{}</p>{}'
            '<p>Не пересылайте это письмо и никому не сообщайте пароль.</p></div></div>',
            title, message, button), "text/html")
        mail.send()
    except Exception:
        logging.getLogger(__name__).error("Не удалось доставить письмо «Шанс». Проверьте подключение SMTP.")


def enqueue(target, purpose, link="", username=""):
    def dispatch():
        if "locmem" in settings.EMAIL_BACKEND:
            deliver(target, purpose, link, username)
        else:
            POOL.submit(deliver, target, purpose, link, username)
    transaction.on_commit(dispatch)


def issue(user, purpose, target):
    raw = secrets.token_urlsafe(32)
    ttl = timedelta(minutes=30) if purpose == "reset" else timedelta(hours=24)
    EmailLink.objects.update_or_create(user=user, purpose=purpose, defaults={
        "target": target, "digest": digest(raw), "binding": binding(user),
        "expires": timezone.now() + ttl})
    enqueue(target, purpose, f"{settings.PUBLIC_ORIGIN}/{purpose}-email#{raw}", user.username)


@transaction.atomic
def request_mail(email, purpose):
    if limited(purpose, email, 3, 900):
        return
    if purpose == "reset":
        user = User.objects.select_for_update().filter(emailidentity__verified=email, is_active=True,
                                                      email__iexact=email).first()
        if user and user.has_usable_password():
            issue(user, purpose, email)
    else:
        user = User.objects.select_for_update().filter(email__iexact=email, is_active=False,
                                                      emailidentity__awaiting_activation=True).first()
        if user and user.has_usable_password():
            issue(user, purpose, user.email)


@transaction.atomic
def consume(data, purpose):
    raw = data.get("token", "")
    if len(raw) != 43:
        return INVALID
    query = EmailLink.objects.filter(digest=digest(raw), purpose=purpose)
    pk = query.values_list("user_id", flat=True).first()
    if not pk:
        return INVALID
    user = User.objects.select_for_update().get(pk=pk)
    ticket = query.select_for_update().filter(expires__gt=timezone.now()).first()
    if not ticket or not secrets.compare_digest(ticket.binding, binding(user)):
        return INVALID
    identity = EmailIdentity.objects.select_for_update().get(user=user)
    if purpose == "invite":
        if (user.is_active or user.has_usable_password() or not identity.awaiting_activation
                or user.email.lower() != ticket.target
                or User.objects.exclude(pk=pk).filter(email__iexact=ticket.target).exists()):
            return INVALID
        form = SetPasswordForm(user, data)
        if not form.is_valid():
            return " ".join(str(msg) for field in form.errors.values() for msg in field)
        user.is_active = True
        form.save()
        identity.verified = ticket.target
        identity.verified_at = timezone.now()
        identity.awaiting_activation = False
        identity.save()
    elif purpose == "verify":
        if not user.is_active and not identity.awaiting_activation:
            return INVALID
        if not user.check_password(data.get("password", "")):
            return "Проверьте пароль аккаунта «Шанс»."
        if User.objects.exclude(pk=pk).filter(email__iexact=ticket.target).exists():
            return INVALID
        if user.is_active and user.email and user.email.lower() != ticket.target:
            enqueue(user.email, "address")
        user.is_active = True
        user.email = ticket.target
        user.save(update_fields=["email", "is_active"])
        identity.verified = ticket.target
        identity.verified_at = timezone.now()
        identity.awaiting_activation = False
        identity.save()
    else:
        if not user.is_active or ticket.target != identity.verified or user.email.lower() != ticket.target:
            return INVALID
        form = SetPasswordForm(user, data)
        if not form.is_valid():
            return " ".join(str(msg) for field in form.errors.values() for msg in field)
        form.save()
        enqueue(ticket.target, "changed")
    EmailLink.objects.filter(user=user).delete()
    return None
