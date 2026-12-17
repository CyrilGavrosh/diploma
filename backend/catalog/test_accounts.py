from django.contrib.auth.models import User
from django.test import TestCase, Client
from .models import Comment, Feature, Favorite, Institution, Message, Preferences


class AccountTests(TestCase):
    fixtures = ["demo"]
    url = "/api/account/"

    def setUp(self):
        self.school = Institution.objects.first()
        self.creds = dict(username="teststudent", password="Example-73884-Only")
        self.registration = dict(action="register", username=self.creds["username"],
            first_name="Тест", email="student@example.org",
            password1=self.creds["password"], password2=self.creds["password"])

    def post(self, action, **data):
        return self.client.post(self.url, dict(action=action, institution=self.school.pk, **data))

    def test_csrf(self):
        client = Client(enforce_csrf_checks=True)
        self.assertEqual(client.post(self.url, self.registration).status_code, 403)
        token = client.get(self.url).json()["csrf"]
        self.assertEqual(client.post(self.url, self.registration, HTTP_X_CSRFTOKEN=token).status_code, 200)

    def test_registration_password_session(self):
        self.assertEqual(self.post(**self.registration).status_code, 200)
        user = User.objects.get()
        self.assertTrue(user.groups.filter(name="Абитуриент").exists())
        self.assertTrue(user.check_password(self.creds["password"]))
        self.assertFalse(user.is_staff)
        self.assertEqual(self.post("password", old_password=self.creds["password"],
            new_password1="Other-Test12345", new_password2="Other-Test12345").status_code, 200)
        self.assertTrue(self.client.get(self.url).json()["user"])
        self.assertIsNone(self.post("logout").json()["user"])
        self.assertEqual(self.post("login", **self.creds).status_code, 400)

    def test_favorites(self):
        self.assertEqual(self.post("favorite", value="yes").status_code, 401)
        self.post(**self.registration)
        for _ in range(2):
            self.post("favorite", value="yes")
        self.assertEqual(Favorite.objects.count(), 1)
        self.post("logout")
        self.assertEqual(self.post("login", **self.creds).json()["user"]["favorites"], [self.school.pk])
        self.post("favorite", value="no")
        self.assertFalse(Favorite.objects.exists())
        self.school.published = False
        self.school.save()
        self.assertEqual(self.post("favorite", value="yes").status_code, 404)

    def test_consent(self):
        self.post(**self.registration)
        values = dict(email="student@example.org", first_name="Тест", needs=[Feature.objects.first().pk])
        self.assertEqual(self.post("profile", **values).status_code, 400)
        self.assertEqual(self.post("profile", consent="yes", **values).status_code, 200)
        self.assertTrue(Preferences.objects.get().needs.exists())
        self.post("profile", email="student@example.org", first_name="Тест")
        self.assertIsNone(Preferences.objects.get().consent_at)
        self.assertFalse(Preferences.objects.get().needs.exists())

    def test_isolation(self):
        self.post(**self.registration)
        self.post("comment", text="Отзыв")
        self.post("inquiry", subject="Вход", text="Где вход?")
        self.post("favorite", value="yes")
        other = User.objects.create_user(username="other")
        Message.objects.create(inquiry=Message.objects.get().inquiry, author=other, text="Ответ")
        self.assertEqual(len(self.client.get(self.url).json()["user"]["inquiries"][0]["messages"]), 2)
        self.client.force_login(other)
        for key in ["comments", "inquiries", "favorites"]:
            self.assertEqual(self.client.get(self.url).json()["user"][key], [])
        self.assertEqual(self.post("delete", id=Comment.objects.get().id).status_code, 404)

    def test_only_moderated_reviews_are_public(self):
        self.post(**self.registration)
        self.post("comment", text="Тест")
        url = f"/api/institutions/{self.school.pk}/"
        self.assertEqual(Client().get(url).json()["reviews"], [])
        Comment.objects.update(status="published")
        review = Client().get(url).json()["reviews"][0]
        self.assertEqual(set(review), {"text", "created_at"})
        self.post("edit", id=Comment.objects.get().id, text="Правка")
        self.assertEqual(Client().get(url).json()["reviews"], [])

    def test_password_rules_and_storage(self):
        from django.contrib.auth.password_validation import validate_password
        from django.core.exceptions import ValidationError
        from django.contrib.auth.hashers import make_password
        good = "Длинная фраза 7"
        validate_password(good)
        self.assertNotEqual(make_password(good), make_password(good))
        for bad in ["Aa1", "только строчные 555", "ТОЛЬКО ЗАГЛАВНЫЕ 555", "Длинная фраза без цифр"]:
            with self.assertRaises(ValidationError):
                validate_password(bad)
        self.assertEqual(self.post(**{**self.registration, "password1": bad, "password2": bad}).status_code, 400)
        self.post(**self.registration)
        self.assertTrue(User.objects.get().password.startswith("argon2$argon2id$"))
        self.assertEqual(self.post("password", old_password=self.creds["password"],
                                   new_password1=bad, new_password2=bad).status_code, 400)

    def test_existing_hash_upgrade(self):
        from django.contrib.auth.hashers import make_password
        legacy = "old-pass"
        u = User.objects.create(username="legacy", password=make_password(legacy, hasher="pbkdf2_sha256"))
        self.assertEqual(self.post("login", username=u.username, password=legacy).status_code, 200)
        u.refresh_from_db()
        self.assertTrue(u.password.startswith("argon2$argon2id$"))
        self.assertTrue(u.check_password(legacy))
