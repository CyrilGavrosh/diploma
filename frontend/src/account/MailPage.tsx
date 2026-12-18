import { Field } from "../ui/Field";
import { useEffect, useState } from "react";
import { ArrowLeft, MailCheck, KeyRound } from "lucide-react";
import { useCatalog } from "../catalog/CatalogProvider";
import { NewPassword, PasswordInput } from "./PasswordFields";

const actions = {
  "/invite-email": {
    action: "invite",
    title: "Создайте пароль",
    body: "Подтвердите адрес почты и задайте пароль для входа в «Шанс». Логин указан в приглашении.",
  },
  "/forgot-password": {
    action: "forgot",
    title: "Забыли пароль?",
    body: "Укажите подтверждённый адрес вашего аккаунта. Ссылка для смены пароля действует 30 минут.",
  },
  "/resend": {
    action: "resend",
    title: "Подтверждение почты",
    body: "Укажите адрес, с которым регистрировались. Новая ссылка действует 24 часа и заменяет предыдущую.",
  },
  "/verify-email": {
    action: "verify",
    title: "Подтвердите почту",
    body: "Введите пароль от аккаунта «Шанс». Не вводите пароль от почтового ящика.",
  },
  "/reset-email": {
    action: "reset",
    title: "Новый пароль",
    body: "После смены пароля потребуется заново войти на всех устройствах.",
  },
};
export default function MailPage() {
  const { send, ready, problem, busy, localMail } = useCatalog();
  const { action, title, body } =
    actions[location.pathname as keyof typeof actions];
  const [token] = useState(() => location.hash.slice(1));
  const [done, finish] = useState(false);
  const verify = action === "verify",
    invite = action === "invite",
    reset = action === "reset" || invite,
    link = reset || verify;
  const valid = !link || /^[A-Za-z0-9_-]{43}$/.test(token);
  const recovery = reset || action === "forgot";
  useEffect(() => {
    document.title = title + " · Шанс";
    if (link) history.replaceState(null, "", location.pathname);
    return () => {
      document.title = "Шанс · Каталог";
    };
  }, [title, link]);
  const success = invite
    ? "Аккаунт активирован"
    : verify
      ? "Почта подтверждена"
      : reset
        ? "Пароль изменён"
        : "Проверьте почту";
  return (
    <main className="wrap authPage">
      <a className="backAuth mailBack" href="/login">
        <ArrowLeft />
        Ко входу
      </a>
      <div className="authGrid">
        <aside>
          <i>{recovery ? <KeyRound /> : <MailCheck />}</i>
          <h2>{recovery ? "Доступ к кабинету" : "Ваш адрес почты"}</h2>
          <p>
            Не пересылайте ссылку. Она открывает доступ к действиям с вашим
            аккаунтом.
          </p>
        </aside>
        <section>
          <h1>{done ? success : valid ? title : "Нужна новая ссылка"}</h1>
          {done ? (
            <>
              <p role="status">
                {link
                  ? "Теперь можно войти с вашим логином и паролем."
                  : recovery
                    ? "Если этот адрес подтверждён в «Шансе», мы отправим инструкции. Проверьте также папку «Спам»."
                    : "Если регистрация ещё не подтверждена, на указанный адрес придёт письмо. Проверьте папку «Спам»."}
              </p>
              {!link && localMail && (
                <p className="mailInfo">
                  Локальный режим. Письма сохраняются на компьютере в
                  .local/mail. Доставка Gmail не включена.
                </p>
              )}
              <a className="mailLogin" href="/login">
                Перейти ко входу
              </a>
            </>
          ) : valid ? (
            <>
              <p>{body}</p>
              <form
                className="fields"
                method="post"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const form = new FormData(e.currentTarget);
                  if (link) form.set("token", token);
                  if (await send(action, form)) finish(true);
                }}
              >
                {reset ? (
                  <NewPassword
                    change
                    invite={invite}
                    disabled={busy || !ready}
                  />
                ) : (
                  <>
                    {verify ? (
                      <PasswordInput
                        current
                        name="password"
                        label="Пароль от «Шанса»"
                      />
                    ) : (
                      <Field
                        label="Электронная почта"
                        type="email"
                        name="email"
                        required
                        autoComplete="email"
                        maxLength={254}
                        placeholder="name@example.com"
                      />
                    )}
                    <button className="primary" disabled={busy || !ready}>
                      {verify ? "Подтвердить почту" : "Отправить ссылку"}
                    </button>
                  </>
                )}
                {problem && <p role="alert">{problem}</p>}
              </form>
            </>
          ) : (
            <p>{"Откройте ссылку из последнего письма ещё раз."}</p>
          )}
          {invite && !done && (
            <p>
              Если ссылка устарела, попросите администратора отправить новое
              приглашение.
            </p>
          )}
          {link && !invite && !done && (
            <div className="authSwitch">
              <a href={verify ? "/resend" : "/forgot-password"}>
                Запросить новую ссылку
              </a>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
