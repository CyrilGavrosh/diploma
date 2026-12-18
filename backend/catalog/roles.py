from django.contrib.auth.models import Group, Permission
from django.core.exceptions import ValidationError

ADMIN = "Администратор"


def administrator(user):
    return (
        user.is_authenticated
        and user.is_active
        and (user.is_superuser or user.groups.filter(name=ADMIN).exists())
    )


def assign_admin(user):
    group, _ = Group.objects.get_or_create(name=ADMIN)
    if group.permissions.exclude(content_type__app_label="catalog", codename="change_proposal").exists():
        raise ValidationError(
            "Группа администратора содержит дополнительные права. Проверьте её в Django."
        )
    group.permissions.add(
        Permission.objects.get(content_type__app_label="catalog", codename="change_proposal")
    )
    user.groups.add(group)


ROLES = {"applicant": "Абитуриент", "representative": "Представитель",
         "moderator": "Модератор", "admin": ADMIN}


def role_for(user):
    if not user.is_authenticated:
        return "guest"
    if user.is_superuser or user.groups.filter(name=ADMIN).exists():
        return "admin"
    if user.has_perm("catalog.change_proposal"):
        return "moderator"
    if user.membership_set.filter(active=True).exists():
        return "representative"
    return "applicant"
