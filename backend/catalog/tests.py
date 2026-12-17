from django.test import TestCase
from .models import Institution
class CatalogTests(TestCase):
    fixtures = ["demo"]

    def test_same_building(self):
        data = self.client.get("/api/catalog/", {"feature":["Лифт","Доступный вход"]}).json()
        self.assertEqual([x["name"] for x in data["items"]], ["Бета"])

    def test_hidden(self):
        Institution.objects.filter(name="Гамма").update(published=False)
        data = self.client.get("/api/catalog/", {"city":"Брест"}).json()
        self.assertEqual(data["items"], [])
        self.assertNotIn("Дизайн", data["specialties"])

    def test_combined(self):
        data = self.client.get("/api/catalog/", {"city":"Минск","specialty":"Дизайн"}).json()
        self.assertEqual(data["items"], [])


from django.db import IntegrityError, transaction
from .models import Building, Photo, Program, Condition, Admission, StudyMode


class IntegrityTests(TestCase):
    fixtures = ["demo"]

    def test_partial_coordinates(self):
        with self.assertRaises(IntegrityError), transaction.atomic():
            Building.objects.update(latitude=53)

    def test_duplicate_condition(self):
        condition = Condition.objects.first()
        condition.pk = None
        with self.assertRaises(IntegrityError), transaction.atomic():
            condition.save()

    def test_photo_owner(self):
        with self.assertRaises(IntegrityError), transaction.atomic():
            Photo.objects.create(file="example.jpg", alt="Вход")

    def test_admission_years(self):
        mode = StudyMode.objects.create(name="Дневная")
        for year in (2026, 2027):
            Admission.objects.create(mode=mode, program=Program.objects.first(), year=year)
        with self.assertRaises(IntegrityError), transaction.atomic():
            Admission.objects.create(mode=mode, program=Program.objects.first(), year=2027)

    def test_foreign_campus(self):
        from django.core.exceptions import ValidationError
        program = Program.objects.first()
        other = Building.objects.exclude(institution=program.institution).first()
        with self.assertRaises(ValidationError):
            program.buildings.add(other)


class MinskTests(TestCase):
    def test_seed_and_visibility(self):
        from django.core.management import call_command
        call_command("minsk")
        call_command("minsk")
        self.assertEqual(Institution.objects.count(), 2)
        for inst in Institution.objects.all():
            url = f"/api/institutions/{inst.pk}/"
            response = self.client.get(url).json()
            self.assertEqual(len(response["buildings"]), 2)
            self.assertEqual(response["buildings"][1]["evidence"], {})
            self.assertGreaterEqual(len(response["admissions"]), 2)
            inst.published = False
            inst.save()
            self.assertEqual(self.client.get(url).status_code, 404)
