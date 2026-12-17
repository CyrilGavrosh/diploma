"""Local macOS setup for the project sender. No secrets in command arguments."""
from pathlib import Path
import re
import smtplib
import ssl
import tkinter as tk
from tkinter import ttk
from concurrent.futures import ThreadPoolExecutor

import certifi
from keyring.backends.macOS import Keyring


def configure(email, secret):
    try:
        context = ssl.create_default_context(cafile=certifi.where())
        with smtplib.SMTP_SSL("smtp.gmail.com", 465, context=context, timeout=15) as smtp:
            smtp.login(email, secret)
    except smtplib.SMTPAuthenticationError:
        return "Google отклонил вход. Проверьте адрес и пароль приложения."
    except OSError:
        return "Не удалось подключиться к Gmail. Проверьте интернет."
    try:
        Keyring().set_password("by.chance.diploma.smtp", email, secret)
        folder = Path(__file__).resolve().parents[1] / ".local"
        folder.mkdir(mode=0o700, exist_ok=True)
        (folder / "gmail").write_text(email)
    except Exception:
        return "Не удалось сохранить настройки. Разрешите доступ к Связке ключей."
    return ""


def main():
    root = tk.Tk()
    root.title("Шанс · Подключение Gmail")
    pane = ttk.Frame(root, padding=26)
    pane.pack(fill="both", expand=True)
    ttk.Label(pane, text="Почта для «Шанса»", font=("Helvetica", 22, "bold")).pack(anchor="w")
    ttk.Label(pane, text="Введите данные отправителя. Пароль приложения сохранится\nв Связке ключей этого Mac. Основной пароль Google не вводите.").pack(anchor="w", pady=12)
    ttk.Label(pane, text="Адрес Gmail").pack(anchor="w")
    address = ttk.Entry(pane, width=48)
    address.pack(fill="x", pady=(4, 12))
    ttk.Label(pane, text="Пароль приложения Google · 16 символов").pack(anchor="w")
    password = ttk.Entry(pane, show="●")
    password.pack(fill="x", pady=4)
    status = tk.StringVar()
    ttk.Label(pane, textvariable=status, wraplength=430).pack(anchor="w", pady=8)
    pool = ThreadPoolExecutor(max_workers=1)

    def finish(task):
        if not task.done():
            root.after(100, finish, task)
            return
        error = task.result()
        button.configure(state="normal")
        if error:
            status.set(error)
            return
        status.set("Gmail подключён. Теперь сайт отправляет новые письма через Gmail.")
        button.configure(text="Готово", command=root.destroy)
        address.configure(state="disabled")
        password.configure(state="disabled")

    def submit():
        email = address.get().strip().lower()
        secret = "".join(password.get().split())
        if not re.fullmatch(r"[a-z0-9.]+@gmail\.com", email):
            status.set("Введите адрес отправителя с окончанием @gmail.com.")
            return
        if not re.fullmatch(r"[a-zA-Z0-9]{16}", secret):
            status.set("Скопируйте пароль приложения из Google. Пробелы можно оставить.")
            return
        password.delete(0, "end")
        status.set("Проверяем подключение…")
        button.configure(state="disabled")
        finish(pool.submit(configure, email, secret))

    button = ttk.Button(pane, text="Подключить Gmail", command=submit)
    button.pack(fill="x")
    root.lift()
    address.focus_set()
    root.mainloop()


if __name__ == "__main__":
    main()
