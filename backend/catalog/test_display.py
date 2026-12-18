from django.contrib.auth.models import User
from django.test import TestCase
from .models import Preferences
from .roles import assign_admin


class DisplayTests(TestCase):
    def test_persistence_validation_and_isolation(self):
        url = "/api/account/"
        options = dict(action="display", theme="yellow", font_percent=200, interface_percent=125,
                       reduce_motion=True, spacious=True, underline_links=True)
        self.assertEqual(self.client.post(url, options).status_code, 401)
        owner = User.objects.create_user("reader")
        assign_admin(owner)
        self.client.force_login(owner)
        self.assertEqual(self.client.post(url, options).status_code, 200)
        for key, value in (("theme", "unknown"), ("font_percent", "0"), ("interface_percent", "999")):
            self.assertEqual(self.client.post(url, {**options, key: value}).status_code, 400)
        self.client.force_login(User.objects.create_user("other"))
        self.assertEqual(self.client.get(url).json()["user"]["display"]["theme"], "standard")
        self.client.force_login(owner)
        options.pop("action")
        self.assertEqual(self.client.get(url).json()["user"]["display"], options)
        self.client.post(url, dict(action="display",theme="standard",font_percent=100,interface_percent=100))
        self.assertFalse(Preferences.objects.get(user=owner).spacious)
