"""Interactive setup. Credentials never pass through command-line arguments."""
from pathlib import Path
import certifi
import getpass
import re
import smtplib
import ssl
import sys
from keyring.backends.macOS import Keyring

if not sys.stdin.isatty():
    raise SystemExit("Откройте Gmail.command в Терминале.")
email = input("Адрес отправителя Gmail: ").strip().lower()
if not re.fullmatch(r"[a-z0-9.]+@gmail\.com", email):
    raise SystemExit("Нужен адрес @gmail.com.")
secret = getpass.getpass("Пароль приложения Google (ввод скрыт): ").replace(" ", "")
if len(secret) != 16:
    raise SystemExit("Нужен 16-значный пароль приложения Google.")
try:
    with smtplib.SMTP_SSL("smtp.gmail.com", 465, context=ssl.create_default_context(cafile=certifi.where()), timeout=15) as smtp:
        smtp.login(email, secret)
except OSError:
    raise SystemExit("Не удалось войти в Gmail. Проверьте сеть и пароль приложения.")
Keyring().set_password("by.chance.diploma.smtp", email, secret)
folder = Path(__file__).resolve().parents[1] / ".local"
folder.mkdir(mode=0o700, exist_ok=True)
(folder / "gmail").write_text(email)
print("Gmail подключён. Можно закрыть окно. Тестовые письма не отправлялись.")
