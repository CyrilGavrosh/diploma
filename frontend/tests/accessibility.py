"""Start an isolated Django instance for the browser checks. Run Vite separately."""
import os
import secrets
import subprocess
import sys
import tempfile
import threading
from pathlib import Path
from wsgiref.simple_server import make_server

import django
from django.conf import settings
from django.core.management import call_command
from django.core.wsgi import get_wsgi_application

frontend = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(frontend.parent / "backend"))
os.environ["DJANGO_SETTINGS_MODULE"] = "config.settings"
with tempfile.TemporaryDirectory() as tmp:
    settings.DATABASES = {"default": {"ENGINE":"django.db.backends.sqlite3","NAME":tmp+"/audit.sqlite3"}}
    settings.MEDIA_ROOT = Path(tmp)
    settings.EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
    django.setup()
    call_command("migrate", verbosity=0)
    call_command("loaddata", "demo", verbosity=0)
    from django.contrib.auth.models import Permission, User
    from catalog.models import Institution, Membership, Proposal, Inquiry
    from catalog.roles import assign_admin

    password = secrets.token_urlsafe(24)
    users = {name:User.objects.create_user(name,password=password) for name in
             ("applicant","office","moderator","admin")}
    assign_admin(users["admin"])
    users["moderator"].user_permissions.add(Permission.objects.get(
        content_type__app_label="catalog",codename="change_proposal"))
    from catalog.models import Admission, Program, StudyMode
    course = Program.objects.get(pk=1)
    Admission.objects.create(program=course, year=2026, profiles="Аналитика",
                             mode=StudyMode.objects.create(name="Дневная"), requirements="Математика")
    Admission.objects.create(program=course, year=2026, profiles="Программирование",
                             mode=StudyMode.objects.create(name="Заочная"), requirements="Математика")
    school = Institution.objects.first()
    Membership.objects.create(user=users["office"],institution=school,active=True)
    Proposal.objects.create(author=users["office"],institution=school,status="submitted",
                            changes={"kind":"contact","id":0,"values":{"department":"Приёмная комиссия","phone":"123"}})
    from catalog.models import Comment
    review = Comment.objects.create(author=users["applicant"],institution=school,text="Как пройти в корпус?",status="published")
    Comment.objects.create(parent=review,author=users["office"],institution=school,signature="Приёмная комиссия",text="Через главный вход.",status="published")
    Comment.objects.create(author=users["applicant"],institution=school,text="Второй отзыв",status="published")
    Inquiry.objects.create(author=users["applicant"],institution=school,subject="Доступный вход")
    with make_server("127.0.0.1",0,get_wsgi_application()) as server:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        subprocess.run(["node","tests/accessibility.cjs"],cwd=frontend,check=True,
                       env={**os.environ,"AUDIT_PORT":str(server.server_port),"AUDIT_PASSWORD":password})
