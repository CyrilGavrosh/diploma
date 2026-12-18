from django.contrib import admin
from .models import Building, Condition, Feature, Institution, InstitutionType, Specialty


class Conditions(admin.TabularInline):
    model = Condition
    extra = 1


@admin.register(Building)
class Buildings(admin.ModelAdmin):
    inlines = [Conditions]


admin.site.register([Feature, Specialty, Institution, InstitutionType])

from django.apps import apps

for model in apps.get_app_config("catalog").get_models():
    if not admin.site.is_registered(model):
        admin.site.register(model)

from django.core.exceptions import ValidationError, ObjectDoesNotExist
from django.db import IntegrityError
from django.utils.html import format_html
from django.contrib.admin.helpers import ActionForm
from django import forms
from .office import decide


class DecisionForm(ActionForm):
    reason = forms.CharField(label="Комментарий к решению", required=False, max_length=2000)

from .models import Proposal, Membership

admin.site.unregister([Proposal, Membership])


@admin.register(Membership)
class Representatives(admin.ModelAdmin):
    list_display = ("user", "institution", "active")
    list_filter = ("active",)
    search_fields = ("user__username", "institution__name")


@admin.register(Proposal)
class Moderation(admin.ModelAdmin):
    list_display = ("id", "institution", "author", "status", "created_at")
    list_filter = ("status", "institution")
    readonly_fields = ("institution", "author", "created_at", "changes", "status", "picture")
    action_form = DecisionForm
    actions = ("approve", "revise", "reject")

    def has_add_permission(self, request):
        return False

    @admin.display(description="Фотография")
    def picture(self, obj):
        if obj.changes.get("image"):
            return format_html('<img width="360" src="/api/preview/{}/">', obj.pk)

    def process(self, request, queryset, decision):
        for pk in queryset.values_list("pk", flat=True):
            try:
                decide(pk, request.user, decision, request.POST.get("reason", ""))
            except (ValidationError, ObjectDoesNotExist, IntegrityError, KeyError):
                self.message_user(request, f"Заявка №{pk} не обработана. Проверьте причину решения, права и актуальность данных.", level="error")
            else:
                self.message_user(request, f"Решение по заявке №{pk} сохранено.")

    @admin.action(description="Одобрить и применить", permissions=["change"])
    def approve(self, request, queryset):
        self.process(request, queryset, "approved")

    @admin.action(description="Вернуть на доработку", permissions=["change"])
    def revise(self, request, queryset):
        self.process(request, queryset, "revision")

    @admin.action(description="Отклонить", permissions=["change"])
    def reject(self, request, queryset):
        self.process(request, queryset, "rejected")
