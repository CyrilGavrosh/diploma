from rest_framework.decorators import api_view
from rest_framework.response import Response
from .models import Feature
from .services import search


@api_view(["GET"])
def catalog(request):
    params = request.query_params
    features = params.getlist("feature")
    if len(features) > 25:
        return Response({"detail": "Слишком много условий"}, status=400)
    rows = search(params.get("city"), params.get("specialty"), features)
    from .models import Admission, Program
    locations = {}
    for school, specialty, building in Program.objects.filter(
            institution__published=True, specialty__archived=False, buildings__isnull=False
    ).values_list("institution_id", "specialty__name", "buildings__pk"):
        locations.setdefault(school, {}).setdefault(specialty, []).append(building)
    profiles = {}
    courses = {}
    for school, specialty, profile, mode in Admission.objects.filter(
            program__institution__published=True, program__specialty__archived=False
    ).values_list("program__institution_id", "program__specialty__name", "profiles", "mode__name").distinct():
        courses.setdefault(school, []).append(dict(name=specialty, profile=profile, mode=mode))
        if not profile:
            continue
        profiles.setdefault(school, {}).setdefault(specialty, []).append(profile)
    return Response({
        "profiles": profiles, "courses": courses, "locations": locations,
        "featureIds": dict(Feature.objects.values_list("name", "id")),
        "features": list(Feature.objects.order_by("name").values_list("name", flat=True)),
        "cities": list(search().order_by("location__name").values_list("location__name", flat=True).distinct()),
        "specialties": sorted({s.name for b in search() for s in b.institution.specialties.all()}),
        "items": [{
            "id": b.pk, "institution": b.institution_id,
            "lat": b.latitude, "lng": b.longitude, "description": b.institution.description,
            "website": b.institution.website, "name": b.institution.short_name or b.institution.name, "fullName": b.institution.name, "kind": b.institution.kind.name,
            "city": b.location.name, "address": b.address,
            "specialties": [s.name for s in b.institution.specialties.all()],
            "conditions": {c.feature.name: c.available for c in b.condition_set.all()},
        } for b in rows],
    })


@api_view(["GET"])
def institution_detail(request, pk):
    from django.shortcuts import get_object_or_404
    from .models import Institution, Admission, Photo
    school = get_object_or_404(Institution, pk=pk, published=True)
    admissions = Admission.objects.filter(program__institution=school,
        program__specialty__archived=False).order_by("-year", "program__specialty__name")
    return Response({
        "photos": [{"src": f"/api/photos/{p.pk}/", "alt": p.alt} for p in Photo.objects.filter(building__institution=school).order_by("-pk")],
        "title": school.name, "source": school.source, "support": school.support,
        "updated": school.updated_at, "verified": school.verified_at,
        "reviews": public_reviews(school),
        "contacts": list(school.contact_set.values("department", "phone", "email", "hours")),
        "documents": list(school.document_set.filter(current=True).values("title","url","number","adopted")),
        "admissions": list(admissions.values("program__specialty__name","mode__name","year","requirements","months","profiles")),
        "buildings": [{
            "id": b.id, "label": b.name, "dormitory": b.dormitory,
            "evidence": {c.feature.name: {"notes": c.notes, "source": c.source,
                "checked": c.checked_on} for c in b.condition_set.all()}
        } for b in school.building_set.prefetch_related("condition_set__feature").order_by("id")],
    })

def public_reviews(school, office=False):
    from collections import defaultdict
    replies = defaultdict(list)
    comments = school.comment_set
    children = comments.filter(parent__isnull=False).exclude(status="deleted")
    if not office:
        children = children.filter(status="published")
    for row in children.order_by("created_at").values("parent_id", "id", "signature", "text", "created_at", "status"):
        replies[row.pop("parent_id")].append(row)
    parents = comments.filter(status="published", parent=None).order_by("-created_at")
    return [dict(row, replies=replies[row["id"]]) for row in parents.values("id", "text", "created_at")]
