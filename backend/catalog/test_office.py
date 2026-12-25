from django.contrib.auth.models import User
from django.test import TestCase
from django.core.exceptions import ValidationError
from .models import Membership, Institution, Proposal, Inquiry, Building
from .office import decide


class OfficeTests(TestCase):
    fixtures = ["demo"]

    def setUp(self):
        self.school = Institution.objects.first()
        self.user = User.objects.create(username="rep")
        self.staff = User.objects.create(username="mod", is_superuser=True)
        self.member = Membership.objects.create(user=self.user, institution=self.school, active=True)
        self.url = f"/api/office/{self.school.pk}/"
        self.client.force_login(self.user)

    def test_isolation(self):
        other = Building.objects.exclude(institution=self.school).first()
        self.assertEqual(self.client.get(f"/api/office/{other.institution_id}/").status_code, 403)
        self.assertEqual(self.client.post(self.url, dict(kind="campus", id=other.pk)).status_code, 400)
        self.assertEqual(self.client.post(self.url, dict(kind="access", building=other.pk,
                            feature=1, available="yes")).status_code, 400)
        self.member.active = False
        self.member.save()
        self.assertEqual(self.client.get(self.url).status_code, 403)

    def test_moderation(self):
        for text in ("First", "Second"):
            self.assertEqual(self.client.post(self.url, dict(kind="school", id=self.school.pk,
                description=text)).status_code, 200)
        first, second = Proposal.objects.order_by("pk")
        self.school.refresh_from_db()
        self.assertNotEqual(self.school.description, "First")
        with self.assertRaises(ValidationError):
            decide(first.pk, self.user, "approved")
        decide(first.pk, self.staff, "approved")
        with self.assertRaises(ValidationError):
            decide(second.pk, self.staff, "approved")
        self.school.refresh_from_db()
        self.assertEqual(self.school.description, "First")

    def test_reply(self):
        thread = Inquiry.objects.create(author=self.staff, institution=self.school, subject="Test")
        data = dict(action="reply", thread=thread.pk, status="answered", text="Reply")
        self.assertEqual(self.client.post(self.url, data).status_code, 200)
        self.assertEqual(thread.message_set.get().text, "Reply")
        thread.institution = Institution.objects.exclude(pk=self.school.pk).first()
        thread.save()
        self.assertEqual(self.client.post(self.url, data).status_code, 400)

    def test_program(self):
        campus = self.school.building_set.first()
        response = self.client.post(self.url, dict(kind="program", new_specialty="New course", buildings=[campus.pk]))
        self.assertEqual(response.status_code, 200, response.content[:100])
        self.assertFalse(self.school.specialties.filter(name="New course").exists())
        decide(Proposal.objects.get().pk, self.staff, "approved")
        self.assertTrue(campus.program_set.filter(specialty__name="New course").exists())

    def test_access_and_contact(self):
        campus = self.school.building_set.first()
        from .models import Feature
        feature = Feature.objects.create(name="New feature")
        for payload in [dict(kind="access", building=campus.pk, feature=feature.pk, available="no"),
                        dict(kind="contact", department="Office", phone="123"),
                        dict(kind="campus", name="New campus", address="Test", location=campus.location_id)]:
            response = self.client.post(self.url, payload)
            self.assertEqual(response.status_code, 200, response.content[:100])
            decide(Proposal.objects.latest("pk").pk, self.staff, "approved")
        self.assertIs(campus.condition_set.get(feature=feature).available, False)
        self.assertTrue(self.school.contact_set.filter(phone="123").exists())
        self.assertTrue(self.school.building_set.filter(name="New campus").exists())

    def test_photo(self):
        from tempfile import TemporaryDirectory
        from io import BytesIO
        from PIL import Image
        from .models import Photo
        campus = self.school.building_set.first()
        image = BytesIO()
        Image.new("RGB", (10, 10)).save(image, "PNG")
        image.seek(0)
        image.name = "test.png"
        with TemporaryDirectory() as root, self.settings(MEDIA_ROOT=root):
            response = self.client.post(self.url, dict(kind="photo", building=campus.pk, alt="Entrance", image=image))
            self.assertEqual(response.status_code, 200, response.content[:100])
            self.assertFalse(Photo.objects.filter(alt="Entrance").exists())
            decide(Proposal.objects.get().pk, self.staff, "approved")
            self.assertTrue(Photo.objects.get(alt="Entrance").file.size)

    def test_decision_api(self):
        from django.contrib.auth.models import Permission
        from .models import Change
        self.client.post(self.url, dict(kind="school", id=self.school.pk, description="New"))
        item = Proposal.objects.get()
        queue = "/api/moderation/"
        url = f"{queue}{item.pk}/"
        self.assertEqual(self.client.get(queue).status_code, 403)
        self.assertEqual(self.client.post(url, {"decision": "approved"}).status_code, 403)
        permission = Permission.objects.get(content_type__app_label="catalog", codename="change_proposal")
        self.user.user_permissions.add(permission)
        self.assertEqual(self.client.post(url, {"decision": "approved"}).status_code, 400)
        moderator = User.objects.create(username="moderator")
        moderator.user_permissions.add(permission)
        self.client.force_login(moderator)
        self.assertTrue(self.client.get("/api/account/").json()["user"]["moderator"])
        self.assertEqual(self.client.get(queue, {"kind":"school", "q":"rep"}).json()["pending"], 1)
        comparison = self.client.get(url).json()["fields"][0]
        self.assertEqual(comparison["before"], self.school.description)
        self.assertEqual(comparison["after"], "New")
        for decision in ("revision", "rejected"):
            self.assertEqual(self.client.post(url, {"decision":decision, "notes":" "}).status_code, 400)
        self.assertEqual(self.client.post(url, {"decision":"revision", "notes":"Check"}).status_code, 200)
        self.user.user_permissions.remove(permission)
        self.client.force_login(self.user)
        self.assertEqual(self.client.get(self.url).json()["history"][0]["notes"], ["Check"])
        body = dict(kind="school", id=self.school.pk, revision=item.pk, description="Corrected")
        self.assertEqual(self.client.post(self.url, body).status_code, 200)
        self.assertEqual(self.client.post(self.url, body).status_code, 400)
        self.client.force_login(moderator)
        url = f"{queue}{Proposal.objects.latest('pk').pk}/"
        self.assertEqual(self.client.post(url, {"decision":"approved"}).status_code, 200)
        self.assertEqual(self.client.post(url, {"decision":"approved"}).status_code, 409)
        self.assertEqual(Change.objects.get().after["description"], "Corrected")
        self.assertEqual(self.client.get(queue, {"history":"1"}).json()["history"], 2)

    def test_rejection_and_staleness(self):
        self.client.post(self.url, dict(kind="school", id=self.school.pk, description="New"))
        self.school.description = "Another edit"
        self.school.save()
        self.client.force_login(self.staff)
        url = f"/api/manage/review/{Proposal.objects.get().pk}/"
        self.assertTrue(self.client.get(url).json()["warning"])
        self.assertEqual(self.client.post(url, {"decision":"approved"}).status_code, 400)
        self.assertEqual(self.client.post(url, {"decision":"rejected","notes":"Outdated"}).status_code, 200)
        self.school.refresh_from_db()
        self.assertEqual(self.school.description, "Another edit")
        self.assertEqual(self.client.get(url).json()["reviews"][0]["author__username"], self.staff.username)

    def test_official_reply(self):
        from .models import Comment
        author = User.objects.create(username="privateLogin")
        review = Comment.objects.create(author=author, institution=self.school, text="Есть ли лифт?", status="published")
        public = f"/api/institutions/{self.school.pk}/"
        payload = dict(action="reviewReply", review=review.pk, text="В первом корпусе", signature="Анна, приёмная комиссия")
        other = Institution.objects.exclude(pk=self.school.pk).first()
        foreign = Comment.objects.create(author=author, institution=other, text="Другой вуз", status="published")
        self.assertEqual(self.client.post(self.url, dict(payload, review=foreign.pk)).status_code, 400)
        self.assertEqual(self.client.post(self.url, payload).status_code, 200)
        self.assertEqual(self.client.post(self.url, payload).status_code, 400)
        self.assertEqual(self.client.get(public).json()["reviews"][0]["replies"], [])
        Comment.objects.filter(parent=review).update(status="published")
        entry = self.client.get(public).json()["reviews"][0]
        self.assertEqual(entry["replies"][0]["signature"], payload["signature"])
        self.assertNotIn(author.username, str(entry))
        review.status = "deleted"
        review.save()
        self.assertEqual(self.client.get(public).json()["reviews"], [])
