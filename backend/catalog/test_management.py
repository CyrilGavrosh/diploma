from io import BytesIO

from django.contrib.auth.models import User
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from openpyxl import load_workbook

from . import models as m
from .roles import administrator, assign_admin


class AdminTests(TestCase):
    fixtures = ("demo",)

    def setUp(self):
        self.admin = User.objects.create_user("manager")
        assign_admin(self.admin)
        self.user = User.objects.create_user("member")
        self.client.force_login(self.admin)
        self.school = m.Institution.objects.first()

    def test_rights(self):
        url = f"/api/manage/users/{self.user.pk}/"
        self.assertEqual(self.client.post(f"/api/manage/users/{self.admin.pk}/").status_code, 403)
        self.client.force_login(self.user)
        self.assertEqual(self.client.get("/api/manage/stats/").status_code, 403)
        self.assertEqual(self.client.post(url, {"admin": "on"}).status_code, 403)
        self.client.force_login(self.admin)
        body = {
            "version": self.client.get(url).json()["version"],
            "active": "on",
            "schools": [self.school.pk],
            "role": "moderator",
            "is_superuser": "on",
        }
        self.assertEqual(self.client.post(url, body).status_code, 400)
        body["role"]="representative"
        self.assertEqual(self.client.post(url, body).status_code, 200)
        self.user.refresh_from_db()
        self.assertFalse(administrator(self.user))
        self.assertFalse(self.user.has_perm("catalog.change_proposal"))
        self.assertTrue(self.user.membership_set.get().active)
        self.assertEqual(self.client.post(url, body).status_code, 409)
        self.assertEqual(
            self.client.post(url, {"role":"applicant", "version": self.client.get(url).json()["version"]}).status_code, 200
        )
        self.user.refresh_from_db()
        self.assertFalse(self.user.is_active)

    def test_forms(self):
        from .management_api import LOCKED, RESOURCES

        for key in RESOURCES:
            url = f"/api/manage/{key}/"
            result = self.client.get(url).json()
            if key not in LOCKED:
                self.assertIn("fields", self.client.get(url + "0/").json(), key)
            if result["rows"] and key != "log":
                self.assertIn(
                    "fields", self.client.get(url + str(result["rows"][0]["id"]) + "/").json(), key
                )
        self.assertEqual(
            self.client.get("/api/manage/stats/").json()["schools"], m.Institution.objects.count()
        )

    def test_catalog(self):
        url = "/api/manage/specialties/"
        result = self.client.post(url + "0/", {"name": "Новая", "code": "XX"}).json()
        item = url + str(result["id"]) + "/"
        details = self.client.get(item).json()
        self.assertEqual(
            self.client.post(
                item, {"version": details["version"], "name": "Новая", "archived": "on"}
            ).status_code,
            200,
        )
        self.assertTrue(m.Specialty.objects.get(pk=result["id"]).archived)
        self.assertEqual(self.client.get("/api/manage/log/").json()["count"], 2)

    def test_excel(self):
        url = "/api/manage/excel/"
        book = load_workbook(BytesIO(self.client.get(url).content))
        sheet = book.active
        sheet.delete_rows(2, sheet.max_row)
        sheet.append(
            [None, "Новый вуз", self.school.kind.name, m.City.objects.first().name, "ул. Тестовая"]
        )
        sheet.append([None, "Ошибка"])
        out = BytesIO()
        book.save(out)

        def upload():
            return SimpleUploadedFile("test.xlsx", out.getvalue())

        result = self.client.post(url, {"file": upload()}).json()
        self.assertEqual(result["inserted"], 1, result)
        self.assertFalse(m.Institution.objects.filter(name="Новый вуз").exists())
        self.assertEqual(
            self.client.post(url, {"file": upload(), "confirm": result["token"]}).status_code, 200
        )
        self.assertTrue(m.Institution.objects.get(name="Новый вуз").building_set.exists())
        self.assertEqual(m.ImportIssue.objects.count(), 1)

    def test_institution_publication(self):
        url = "/api/manage/schools/"
        body = {
            "name": "Тестовый колледж",
            "kind": self.school.kind_id,
            "city": m.City.objects.first().pk,
        }
        pk = self.client.post(url + "0/", body).json()["id"]
        item = url + str(pk) + "/"
        body.update(version=self.client.get(item).json()["version"], published="on")
        self.assertEqual(self.client.post(item, body).status_code, 400)
        campus = self.client.post(
            "/api/manage/campuses/0/", {"institution": pk, "address": "Новая", "location": body["city"]}
        ).json()["id"]
        self.assertEqual(self.client.post(item, body).status_code, 200)
        self.assertTrue(
            any(row["institution"] == pk for row in self.client.get("/api/catalog/").json()["items"])
        )
        path = f"/api/manage/campuses/{campus}/"
        self.assertEqual(
            self.client.post(
                path, {"action": "delete", "version": self.client.get(path).json()["version"]}
            ).status_code,
            400,
        )

    def test_admin_role_and_revocation(self):
        url = f"/api/manage/users/{self.user.pk}/"
        for state in [True, False]:
            body = {"active": "on", "version": self.client.get(url).json()["version"]}
            body["role"]="admin" if state else "applicant"
            self.assertEqual(self.client.post(url, body).status_code, 200)
            user = User.objects.get(pk=self.user.pk)
            self.assertEqual(administrator(user), state)
            self.assertEqual(user.has_perm("catalog.change_proposal"), state)
            self.assertFalse(user.is_staff)

    def test_cabinet_access_matrix(self):
        from django.contrib.auth.models import Permission
        users = {role: User.objects.create_user(role,password="Demo-Example-2026") for role in
                 ("applicant","representative","moderator","admin")}
        assign_admin(users["admin"])
        users["moderator"].user_permissions.add(Permission.objects.get(
            content_type__app_label="catalog",codename="change_proposal"))
        m.Membership.objects.create(user=users["representative"],institution=self.school,active=True)
        urls = {"/api/manage/stats/":"admin","/api/manage/review/":"admin",
                "/api/moderation/":"moderator",f"/api/office/{self.school.pk}/":"representative"}
        for role in users:
            self.client.logout()
            result=self.client.post("/api/account/",{"action":"login","username":role,"password":"Demo-Example-2026"})
            self.assertEqual(result.json()["user"]["role"],role)
            for url,allowed in urls.items():
                with self.subTest(role=role,url=url):
                    self.assertEqual(self.client.get(url).status_code,200 if role==allowed else 403)
                    if role!=allowed:
                        self.assertEqual(self.client.post(url,{}).status_code,403)
            result=self.client.post("/api/account/",{"action":"favorite","institution":self.school.pk,"value":"yes"})
            self.assertEqual(result.status_code,200 if role=="applicant" else 403)
