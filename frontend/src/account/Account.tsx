import { Timestamp } from "../institution/Reviews";
import Administration from "../admin/Administration";
import Moderation from "./Moderation";
import Office from "./Office";
import { Field } from "../ui/Field";
import { NewPassword, PasswordInput } from "./PasswordFields";
import { useState, useEffect } from "react";
import {
  Heart,
  UserRound,
  MessageCircle,
  Mail,
  KeyRound,
  LogOut,
  ArrowUpRight,
  GraduationCap,
} from "lucide-react";
import { useCatalog } from "../catalog/CatalogProvider";
import { date } from "../institution/types";
import type { Applicant } from "./useAccount";
import "./account.css";
const tabs = [
  ["Избранное", Heart],
  ["Обращения", Mail],
  ["Отзывы", MessageCircle],
  ["Профиль", UserRound],
  ["Пароль", KeyRound],
] as const;
const labels: Record<string, string> = {
  pending: "На модерации",
  published: "Опубликован",
  rejected: "Отклонён",
  new: "Новое",
  processing: "В работе",
  clarification: "Требует уточнения",
  answered: "Получен ответ",
  closed: "Закрыто",
};
function previous(): number[] {
  try {
    const values = JSON.parse(localStorage.chanceFavs || "[]");
    return Array.isArray(values) ? values.filter(Number.isInteger) : [];
  } catch {
    return [];
  }
}
export default function Account() {
  const { user, ready, ask } = useCatalog();
  useEffect(() => {
    document.title = "Личный кабинет · Шанс";
    return () => {
      document.title = "Шанс · Каталог";
    };
  }, []);
  if (!ready) return <main className="wrap">Проверяем сессию…</main>;
  if (!user)
    return (
      <main className="wrap empty">
        <h1>Личный кабинет</h1>
        <button className="primary" onClick={() => ask("login")}>
          Войти
        </button>
        <button onClick={() => ask("register")}>Создать аккаунт</button>
      </main>
    );
  return <Dashboard key={user.id} user={user} />;
}
function Dashboard({ user }: { user: Applicant }) {
  const [version, renew] = useState(0);
  const {
    data,
    go,
    reset,
    only,
    showMap,
    filter,
    expand,
    open,
    send,
    busy,
    favorite,
    setCompare,
    report,
  } = useCatalog();
  const [tab, select] = useState(0),
    [message, note] = useState(""),
    [legacy, old] = useState(previous);
  const schools = new Map(data?.items.map((b) => [b.institution, b]));
  const counts = [
    user.favorites.length,
    user.inquiries.length,
    user.comments.length,
  ];
  function catalog(personal = false) {
    reset();
    only(false);
    showMap(false);
    if (personal) {
      filter(user.needs);
      expand(true);
    }
    go(personal ? "top" : "results");
  }
  if (user.role === "admin") return <Administration />;
  if (user.role === "moderator") return <Moderation />;
  if (user.role === "representative") return <Office user={user} />;
  if (user.role !== "applicant")
    return <main className="wrap">Обновите страницу для проверки роли.</main>;
  return (
    <main className="wrap cabinet">
      <div className="welcome">
        <div>
          <small>Личный кабинет · Абитуриент</small>
          <h1>Здравствуйте, {user.first_name || user.username}!</h1>
          <button onClick={() => catalog(!!user.needs.length)}>
            {user.needs.length ? "Найти по моим условиям" : "Перейти в каталог"}
            <ArrowUpRight />
          </button>
        </div>
      </div>
      <div className="dashboard">
        <aside>
          {tabs.map(([label, Icon], i) => (
            <button
              key={label}
              aria-pressed={tab === i}
              onClick={() => {
                note("");
                report("");
                select(i);
              }}
            >
              <Icon />
              {label}
              {i < 3 && <small>{counts[i]}</small>}
            </button>
          ))}
          <button
            disabled={busy}
            onClick={async () => {
              if (await send("logout")) {
                reset();
                only(false);
                setCompare([]);
                go("top");
              }
            }}
          >
            <LogOut />
            Выйти
          </button>
        </aside>
        <section className="panel">
          <h2 aria-live="polite" aria-atomic="true">
            {tabs[tab][0]}
          </h2>
          {tab === 0 && (
            <>
              {legacy.length > 0 && (
                <div className="entry">
                  <p>
                    В этом браузере есть старая подборка. Переносите только свои
                    записи в аккаунт {user.username}.
                  </p>
                  <button
                    onClick={async () => {
                      const f = new FormData();
                      legacy.forEach((id) => f.append("ids", String(id)));
                      if (await send("import", f)) {
                        localStorage.removeItem("chanceFavs");
                        old([]);
                      }
                    }}
                  >
                    Перенести доступные учреждения
                  </button>
                </div>
              )}
              {!counts[0] && (
                <div className="placeholder">
                  <Heart />
                  <h3>Здесь появятся выбранные вузы</h3>
                  <p>
                    Нажмите на сердце в карточке учреждения, чтобы сохранить его
                    для сравнения.
                  </p>
                  <button className="primary" onClick={() => catalog()}>
                    Выбрать учреждение
                  </button>
                </div>
              )}
              {user.favorites.map((id) => {
                const b = schools.get(id);
                return (
                  b && (
                    <div className="entry savedRow" key={id}>
                      <i>
                        <GraduationCap />
                      </i>
                      <button onClick={() => open(id)}>
                        {b.fullName || b.name}
                        <small>
                          {b.city} · {b.kind}
                        </small>
                      </button>
                      <button
                        aria-label={"Убрать из избранного " + b.name}
                        onClick={() => favorite(id)}
                      >
                        <Heart fill="currentColor" />
                      </button>
                    </div>
                  )
                );
              })}
            </>
          )}
          {tab === 1 && (
            <>
              {!counts[1] && (
                <p>
                  Пока нет обращений. Откройте страницу учреждения и нажмите
                  «Задать вопрос».
                </p>
              )}
              {user.inquiries.map((item) => (
                <details className="entry" key={item.id}>
                  <summary>
                    {item.subject} · {labels[item.status]}
                    <small>
                      {item.name} · {date(item.created_at)}
                    </small>
                  </summary>
                  {item.messages.map((m, i) => (
                    <div key={i}>
                      <strong>
                        {m.mine ? "Вы" : "Ответ учреждения"} · {date(m.date)}
                      </strong>
                      <p>{m.text}</p>
                    </div>
                  ))}
                </details>
              ))}
            </>
          )}
          {tab === 2 && (
            <>
              {!counts[2] && <p>Вы пока не оставляли отзывов.</p>}
              {user.comments.map((c) => (
                <form
                  className="fields entry"
                  key={c.id}
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (await send("edit", new FormData(e.currentTarget)))
                      note("Отзыв отправлен на повторную модерацию.");
                  }}
                >
                  <strong>{c.institution__name}</strong>
                  <small>
                    <Timestamp value={c.created_at} /> · {labels[c.status]}
                  </small>
                  {c.replies.map((r) => (
                    <div className="officialReply" key={r.id}>
                      <b>{r.signature || "Ответ учреждения"}</b>
                      <br />
                      <Timestamp value={r.created_at} />
                      <p>{r.text}</p>
                    </div>
                  ))}
                  <input type="hidden" name="id" value={c.id} />
                  <label>
                    Текст отзыва
                    <textarea
                      name="text"
                      defaultValue={c.text}
                      maxLength={3000}
                      required
                    />
                  </label>
                  <div className="tools">
                    <button disabled={busy}>Сохранить</button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (
                          confirm("Удалить отзыв?") &&
                          (await send("delete", { id: String(c.id) }))
                        )
                          note("Отзыв удалён.");
                      }}
                    >
                      Удалить
                    </button>
                  </div>
                </form>
              ))}
            </>
          )}
          {tab === 3 && data && (
            <form
              className="fields"
              onSubmit={async (e) => {
                e.preventDefault();
                note("");
                const form = e.currentTarget;
                const fields = new FormData(form);
                const changing =
                  String(fields.get("email")).trim().toLowerCase() !==
                  user.email.toLowerCase();
                if (await send("profile", fields)) {
                  note(
                    changing
                      ? "Проверьте новую почту. Если адрес доступен, на него придёт ссылка. До подтверждения действует прежний адрес."
                      : "Изменения сохранены.",
                  );
                  const password = form.elements.namedItem(
                    "current_password",
                  ) as HTMLInputElement;
                  password.value = "";
                }
              }}
            >
              <small>Логин · {user.username}</small>
              <Field
                label="Имя"
                name="first_name"
                defaultValue={user.first_name}
                maxLength={100}
                required
              />
              <Field
                label="Фамилия"
                name="last_name"
                defaultValue={user.last_name}
                maxLength={150}
              />
              <Field
                label="Электронная почта"
                type="email"
                name="email"
                key={user.email}
                defaultValue={user.email}
                required
                placeholder="name@example.com"
              />
              {user.verified ? (
                <small>Почта подтверждена</small>
              ) : (
                <>
                  <small>
                    Подтвердите текущий адрес для восстановления пароля.
                  </small>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      if (await send("verify_profile"))
                        note("Проверьте текущий почтовый ящик.");
                    }}
                  >
                    Подтвердить текущую почту
                  </button>
                </>
              )}
              <PasswordInput
                optional
                current
                name="current_password"
                label="Текущий пароль для смены почты"
              />
              <fieldset>
                <legend>Условия обучения · по желанию</legend>
                <p>
                  Выберите, что важно при поиске корпуса. Диагноз указывать не
                  нужно. Чтобы удалить сведения, снимите все отметки и сохраните
                  профиль.
                </p>
                {data.features.map((f) => (
                  <label key={f}>
                    <input
                      type="checkbox"
                      name="needs"
                      value={data.featureIds[f]}
                      defaultChecked={user.needs.includes(f)}
                    />
                    {f}
                  </label>
                ))}
                <label className="consent">
                  <input
                    type="checkbox"
                    name="consent"
                    value="yes"
                    defaultChecked={user.needs.length > 0}
                  />
                  Согласен на хранение выбранных условий в профиле для подбора
                  учреждений.
                </label>
              </fieldset>
              <button className="primary" disabled={busy}>
                Сохранить профиль
              </button>
            </form>
          )}
          {tab === 4 && (
            <form
              className="fields"
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget;
                note("");
                if (await send("password", new FormData(form))) {
                  form.reset();
                  renew((v) => v + 1);
                  note("Пароль изменён.");
                }
              }}
            >
              <PasswordInput
                key={"old" + version}
                current
                name="old_password"
                label="Текущий пароль"
              />
              <NewPassword key={version} change disabled={busy} />
            </form>
          )}
          <p role="status">{message}</p>
        </section>
      </div>
    </main>
  );
}
