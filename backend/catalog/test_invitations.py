from django.contrib.auth.models import User
from django.core import mail
from django.core.cache import cache
from django.test import Client, TestCase

from .models import EmailLink, Institution
from .roles import assign_admin, role_for


class InvitationTests(TestCase):
    fixtures = ("demo",)

    def setUp(self):
        cache.clear()
        self.admin = User.objects.create_user("manager")
        assign_admin(self.admin)
        self.client.force_login(self.admin)
        self.payload = dict(
            username="newuser", first_name="Анна", email="example@example.org", role="moderator"
        )
        self.base = "/api/manage/users/"

    def create(self):
        self.assertIn("fields", self.client.get(self.base + "0/").json())
        with self.captureOnCommitCallbacks(execute=True):
            result = self.client.post(self.base + "0/", self.payload)
        self.assertEqual(result.status_code, 200, result.content)
        self.user = User.objects.get(pk=result.json()["id"])
        self.url = self.base + str(self.user.pk) + "/"
        return mail.outbox[-1].body.split("#")[-1].strip()

    def action(self, action):
        with self.captureOnCommitCallbacks(execute=True):
            response = self.client.post(
                self.url, dict(action=action, version=self.client.get(self.url).json()["version"])
            )
        self.assertEqual(response.status_code, 200, response.content)

    def test_invite_and_block(self):
        token = self.create()
        self.assertFalse(self.user.has_usable_password())
        self.assertFalse(self.user.is_active)
        self.assertEqual(role_for(self.user), "moderator")
        self.assertEqual(self.client.post(self.base + "0/", self.payload).status_code, 400)
        guest = Client()
        pwd = "Test-Only-8907654"
        body = dict(action="invite", token=token, new_password1=pwd, new_password2=pwd)
        self.assertEqual(guest.post("/api/account/", body).status_code, 200)
        self.assertEqual(guest.post("/api/account/", body).status_code, 400)
        self.assertTrue(guest.login(username="newuser", password=pwd))
        self.assertEqual(guest.get("/api/moderation/").status_code, 200)
        self.action("logout_all")
        self.assertIsNone(guest.get("/api/account/").json()["user"])
        self.assertTrue(guest.login(username="newuser", password=pwd))
        self.action("reset")
        self.assertTrue(EmailLink.objects.filter(user=self.user, purpose="reset").exists())
        self.action("block")
        self.assertFalse(guest.login(username="newuser", password=pwd))
        self.assertFalse(EmailLink.objects.filter(user=self.user).exists())
        self.action("unblock")
        self.assertIsNone(guest.get("/api/account/").json()["user"])
        self.assertTrue(guest.login(username="newuser", password=pwd))
        self.assertEqual(guest.get("/api/moderation/").status_code, 200)

    def test_revocation(self):
        self.payload.update(role="representative", schools=[Institution.objects.first().pk])
        old = self.create()
        self.action("revoke")
        self.action("reinvite")
        self.assertNotEqual(mail.outbox[-1].body.split("#")[-1].strip(), old)
        self.assertEqual(
            Client().post("/api/account/", dict(action="invite", token=old)).status_code, 400
        )
        self.assertFalse(self.user.is_active)
        self.assertEqual(role_for(self.user), "representative")

    def test_permissions(self):
        self.assertEqual(Client().post(self.base + "0/", self.payload).status_code, 403)
        self.payload.update(role="representative")
        self.assertEqual(self.client.post(self.base + "0/", self.payload).status_code, 400)
        self.assertFalse(User.objects.filter(username="newuser").exists())

    def test_expired_invite_and_public_resend(self):
        from datetime import timedelta

        from django.utils import timezone

        token = self.create()
        guest = Client()
        with self.captureOnCommitCallbacks(execute=True):
            guest.post("/api/account/", dict(action="resend", email=self.user.email))
        self.assertEqual(len(mail.outbox), 1)
        EmailLink.objects.filter(user=self.user).update(expires=timezone.now() - timedelta(seconds=1))
        self.assertEqual(self.client.get(self.url).json()["access"]["status"], "Приглашение истекло")
        self.assertEqual(
            guest.post(
                "/api/account/",
                dict(
                    action="invite",
                    token=token,
                    new_password1="Example-Password-123",
                    new_password2="Example-Password-123",
                ),
            ).status_code,
            400,
        )
        self.user.refresh_from_db()
        self.assertFalse(self.user.is_active)
