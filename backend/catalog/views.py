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
    return Response({
        "features": list(Feature.objects.order_by("name").values_list("name", flat=True)),
        "cities": list(search().order_by("location__name").values_list("location__name", flat=True).distinct()),
        "specialties": sorted({s.name for b in search() for s in b.institution.specialties.all()}),
        "items": [{
            "id": b.pk, "institution": b.institution_id,
            "lat": b.latitude, "lng": b.longitude, "description": b.institution.description,
            "website": b.institution.website, "name": b.institution.name, "kind": b.institution.kind.name,
            "city": b.location.name, "address": b.address,
            "specialties": [s.name for s in b.institution.specialties.all()],
            "conditions": {c.feature.name: c.available for c in b.condition_set.all()},
        } for b in rows],
    })
