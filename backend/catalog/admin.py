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
