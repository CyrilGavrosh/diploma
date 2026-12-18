from django.db.models import Prefetch

from .models import Building, Specialty


def search(city="", specialty="", features=()):
    buildings = Building.objects.filter(institution__published=True)
    if city:
        buildings = buildings.filter(location__name=city)
    if specialty:
        buildings = buildings.filter(
            institution__specialties__name=specialty, institution__specialties__archived=False
        )
    for name in set(features):
        buildings = buildings.filter(condition__feature__name=name, condition__available=True)
    return (
        buildings.select_related("location", "institution__kind")
        .prefetch_related(
            Prefetch("institution__specialties", queryset=Specialty.objects.filter(archived=False)),
            "condition_set__feature",
        )
        .order_by("institution__name", "id")
    )
