import ssl
from functools import cached_property

import certifi
from django.core.mail.backends.smtp import EmailBackend


class SecureSMTP(EmailBackend):
    @cached_property
    def ssl_context(self):
        return ssl.create_default_context(cafile=certifi.where())
