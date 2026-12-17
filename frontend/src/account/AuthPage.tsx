import { useEffect } from "react";
import { ArrowLeft, GraduationCap } from "lucide-react";
import { useCatalog } from "../catalog/CatalogProvider";
import { NewPassword, PasswordInput } from "./PasswordFields";
import "./auth.css";

export default function AuthPage({ signup }: { signup: boolean }) {
  const { send, ready, problem, user, busy, cabinet, go, ask, open } =
    useCatalog();
  const title = signup ? "Регистрация" : "Вход в кабинет";
  const { pending, from } = history.state ?? {};
  useEffect(() => {
    document.title = title + " · Шанс";
    return () => {
      document.title = "Шанс · Каталог";
    };
  }, [title]);
  return (
    <main className="wrap authPage">
      <button
        className="backAuth"
        onClick={() => (from > 0 ? open(from) : go("top"))}
      >
        <ArrowLeft />
        {from > 0 ? "К учреждению" : "На главную"}
      </button>
      <div className="authGrid">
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
                    ? "Создайте профиль абитуриента."
                    : "Введите логин и пароль от аккаунта «Шанс»."}
              </p>
              <form
                className="fields"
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
                    <label>
                      Имя
                      <input
                        name="first_name"
                        required
                        autoComplete="given-name"
                        maxLength={100}
                      />
                    </label>
                    <label>
                      Электронная почта
                      <input
                        type="email"
                        name="email"
                        required
                        autoComplete="email"
                        maxLength={254}
                      />
                    </label>
                  </>
                )}
                <label>
                  Логин
                  <input
                    name="username"
                    required
                    autoComplete="username"
                    maxLength={150}
                    autoCapitalize="none"
                  />
                </label>
                {signup ? (
                  <NewPassword disabled={busy || !ready} />
                ) : (
                  <>
                    <PasswordInput current name="password" label="Пароль" />
                    <button disabled={busy || !ready} className="primary">
                      Войти
                    </button>
                  </>
                )}
                {problem && <p role="alert">{problem}</p>}
              </form>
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
