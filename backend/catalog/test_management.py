from io import BytesIO
from django.test import TestCase
from django.contrib.auth.models import User
from django.core.files.uploadedfile import SimpleUploadedFile
from openpyxl import load_workbook
from . import models as m
from .roles import assign_admin, administrator


class AdminTests(TestCase):
    fixtures=["demo"]

    def setUp(self):
        self.admin=User.objects.create_user("manager")
        assign_admin(self.admin)
        self.user=User.objects.create_user("member")
        self.client.force_login(self.admin)
        self.school=m.Institution.objects.first()

    def test_rights(self):
        url=f"/api/manage/users/{self.user.pk}/"
        self.assertEqual(self.client.post(f"/api/manage/users/{self.admin.pk}/").status_code,403)
        self.client.force_login(self.user)
        self.assertEqual(self.client.get("/api/manage/stats/").status_code,403)
        self.assertEqual(self.client.post(url,{"admin":"on"}).status_code,403)
        self.client.force_login(self.admin)
        body=dict(version=self.client.get(url).json()["version"],active="on",schools=[self.school.pk],moderator="on",is_superuser="on")
        self.assertEqual(self.client.post(url,body).status_code,200)
        self.user.refresh_from_db()
        self.assertFalse(administrator(self.user))
        self.assertTrue(self.user.has_perm("catalog.change_proposal"))
        self.assertTrue(self.user.membership_set.get().active)
        self.assertEqual(self.client.post(url,body).status_code,409)
        self.assertEqual(self.client.post(url,{"version":self.client.get(url).json()["version"]}).status_code,200)
        self.user.refresh_from_db()
        self.assertFalse(self.user.is_active)

    def test_forms(self):
        from .management_api import RESOURCES,LOCKED
        for key in RESOURCES:
            url=f"/api/manage/{key}/"
            result=self.client.get(url).json()
            if key not in LOCKED:
                self.assertIn("fields",self.client.get(url+"0/").json(),key)
            if result["rows"] and key!="log":
                self.assertIn("fields",self.client.get(url+str(result["rows"][0]["id"])+"/").json(),key)
        self.assertEqual(self.client.get("/api/manage/stats/").json()["schools"],m.Institution.objects.count())

    def test_catalog(self):
        url="/api/manage/specialties/"
        result=self.client.post(url+"0/",dict(name="Новая",code="XX")).json()
        item=url+str(result["id"])+"/"
        details=self.client.get(item).json()
        self.assertEqual(self.client.post(item,dict(version=details["version"],name="Новая",archived="on")).status_code,200)
        self.assertTrue(m.Specialty.objects.get(pk=result["id"]).archived)
        self.assertEqual(self.client.get("/api/manage/log/").json()["count"],2)

    def test_excel(self):
        url="/api/manage/excel/"
        book=load_workbook(BytesIO(self.client.get(url).content))
        sheet=book.active
        sheet.delete_rows(2,sheet.max_row)
        sheet.append([None,"Новый вуз",self.school.kind.name,m.City.objects.first().name,"ул. Тестовая"])
        sheet.append([None,"Ошибка"])
        out=BytesIO()
        book.save(out)
        def upload():
            return SimpleUploadedFile("test.xlsx",out.getvalue())
        result=self.client.post(url,dict(file=upload())).json()
        self.assertEqual(result["inserted"],1,result)
        self.assertFalse(m.Institution.objects.filter(name="Новый вуз").exists())
        self.assertEqual(self.client.post(url,dict(file=upload(),confirm=result["token"])).status_code,200)
        self.assertTrue(m.Institution.objects.get(name="Новый вуз").building_set.exists())
        self.assertEqual(m.ImportIssue.objects.count(),1)
