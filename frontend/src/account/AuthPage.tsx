import { Field } from "../ui/Field";
import { useEffect, useState } from "react";
import { ArrowLeft, GraduationCap } from "lucide-react";
import { useCatalog } from "../catalog/CatalogProvider";
import { NewPassword, PasswordInput } from "./PasswordFields";
import "./auth.css";

export default function AuthPage({ signup }: { signup: boolean }) {
  const [submitted, setSubmitted] = useState(false);
  const {
    localMail,
    loginRole,
    send,
    ready,
    problem,
    user,
    busy,
    cabinet,
    go,
    ask,
    open,
  } = useCatalog();
  const title = signup ? "Регистрация" : "Вход в кабинет";
  const { pending, from } = history.state ?? {};
  useEffect(() => {
    document.title = title + " · Шанс";
    return () => {
      document.title = "Шанс · Каталог";
    };
  }, [title]);
  if (submitted)
    return (
      <main className="wrap authPage">
        <div className={signup ? "authGrid registration" : "authGrid"}>
          <aside>
            <i>
              <GraduationCap />
            </i>
            <h2>Ещё один шаг</h2>
          </aside>
          <section>
            <h1>Проверьте почту</h1>
            <p>
              Для нового аккаунта придёт ссылка на 24 часа. Откройте её на этом
              компьютере и введите пароль, который только что придумали для
              «Шанса».
            </p>
            <p>
              Если адрес уже зарегистрирован, новое письмо не придёт.{" "}
              <a href="/login">Войдите</a> или{" "}
              <a href="/forgot-password">восстановите пароль</a>.
            </p>
            {localMail && (
              <p className="mailInfo">
                Локальный режим. Письмо сохраняется на компьютере в .local/mail.
                Доставка Gmail не включена.
              </p>
            )}
            <a href="/resend">Запросить новую ссылку</a>
            <div className="authSwitch">
              <a href="/login">Войти после подтверждения</a>
            </div>
          </section>
        </div>
      </main>
    );
  return (
    <main className="wrap authPage">
      <button
        className="backAuth"
        onClick={() => (from > 0 ? open(from) : go("top"))}
      >
        <ArrowLeft />
        {from > 0 ? "К учреждению" : "На главную"}
      </button>
      <div className={signup ? "authGrid registration" : "authGrid"}>
        <aside>
          <i>
            <GraduationCap />
          </i>
          <h2>
            Ваш выбор
            <br />в одном месте
          </h2>
          <p>
            Сохраняйте вузы, подбирайте условия обучения и следите за ответами
            приёмных комиссий.
          </p>
        </aside>
        <section>
          <h1>{title}</h1>
          {user ? (
            <>
              <p>Вы вошли как {user.username}.</p>
              <button className="primary" onClick={cabinet}>
                Открыть кабинет
              </button>
            </>
          ) : (
            <>
              <p>
                {pending
                  ? "После входа учреждение добавится в избранное."
                  : signup
                    ? "После регистрации подтвердите адрес по ссылке из письма."
                    : "Введите логин и пароль от аккаунта «Шанс»."}
              </p>
              <form
                className={signup ? "fields signupFields" : "fields"}
                method="post"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (
                    !(await send(
                      signup ? "register" : "login",
                      new FormData(e.currentTarget),
                    ))
                  )
                    return;
                  if (signup) {
                    setSubmitted(true);
                    return;
                  }
                  if (loginRole.current !== "applicant") {
                    cabinet();
                    return;
                  }
                  if (pending)
                    await send("favorite", {
                      institution: String(pending),
                      value: "yes",
                    });
                  if (from > 0) open(from);
                  else cabinet();
                }}
              >
                {signup && (
                  <>
                    <Field
                      label="Имя"
                      placeholder="Анна"
                      name="first_name"
                      required
                      autoComplete="given-name"
                      maxLength={100}
                    />
                  </>
                )}
                <Field
                  label="Логин"
                  placeholder="anna_s"
                  name="username"
                  required
                  autoComplete="username"
                  maxLength={150}
                  autoCapitalize="none"
                />
                {signup && (
                  <Field
                    label="Электронная почта"
                    type="email"
                    placeholder="name@example.com"
                    name="email"
                    required
                    autoComplete="email"
                    maxLength={254}
                  />
                )}
                {signup ? (
                  <NewPassword disabled={busy} />
                ) : (
                  <>
                    <PasswordInput current name="password" label="Пароль" />
                    <button disabled={busy} className="primary">
                      {busy
                        ? ready
                          ? "Входим…"
                          : "Проверяем соединение…"
                        : "Войти"}
                    </button>
                  </>
                )}
                {problem && <p role="alert">{problem}</p>}
              </form>
              {!signup && (
                <div className="mailLinks">
                  <a href="/forgot-password">Забыли пароль?</a>
                  <a href="/resend">Подтвердить почту</a>
                </div>
              )}
              <div className="authSwitch">
                {signup ? "Уже есть аккаунт?" : "Нет аккаунта?"}{" "}
                <a
                  href={signup ? "/login" : "/register"}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey) return;
                    e.preventDefault();
                    ask(signup ? "login" : "register");
                  }}
                >
                  {signup ? "Войти" : "Зарегистрироваться"}
                </a>
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
