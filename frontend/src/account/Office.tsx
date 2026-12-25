import { Reviews } from "../institution/Reviews";
import type { SiteDetails } from "../institution/types";
import { MessageSquare } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import {
  Building2,
  Phone,
  MapPin,
  Accessibility,
  GraduationCap,
  Images,
  Inbox,
  History,
  LogOut,
  ArrowUpRight,
  RefreshCw,
  Plus,
} from "lucide-react";
import type { Applicant } from "./useAccount";
import { useCatalog } from "../catalog/CatalogProvider";
import { date } from "../institution/types";
import "./office.css";

const menu = [
  ["school", "Учреждение", Building2],
  ["contact", "Контакты", Phone],
  ["program", "Специальности", GraduationCap],
  ["campus", "Корпуса", MapPin],
  ["access", "Доступность", Accessibility],
  ["photo", "Фотографии", Images],
  ["threads", "Обращения", Inbox],
  ["reviews", "Отзывы", MessageSquare],
  ["history", "Мои заявки", History],
] as const;
type Section = (typeof menu)[number][0];
type Kind = Exclude<Section, "reviews" | "threads" | "history">;
type Row = { id: number; [key: string]: string | number | boolean | number[] };
type Option = { id: number; name: string };
type Data = {
  reviews: SiteDetails["reviews"];
  csrf: string;
  rows: Record<Kind, Row[]>;
  cities: Option[];
  features: Option[];
  specialties: Option[];
  threads: {
    id: number;
    sender: string;
    subject: string;
    status: string;
    applicant: number;
    messages: { author_id: number; text: string; created_at: string }[];
  }[];
  history: {
    id: number;
    date: string;
    kind: Kind;
    target: number;
    revision?: number;
    status: string;
    notes: string[];
    values: Record<string, string>;
  }[];
};
export const states: Record<string, string> = {
  new: "Новое",
  processing: "В работе",
  clarification: "Нужно уточнение",
  answered: "Ответ отправлен",
  closed: "Закрыто",
  submitted: "На модерации",
  review: "На проверке",
  approved: "Одобрено",
  revision: "На доработку",
  rejected: "Отклонено",
  draft: "Черновик",
};
export const title = (key: string) =>
  menu.find((m) => m[0] === key)?.[1] || "Изменение";
export default function Office({ user }: { user: Applicant }) {
  const [id, choose] = useState(user.schools[0].institution_id);
  const school =
    user.schools.find((s) => s.institution_id === id) ?? user.schools[0];
  const { open } = useCatalog();
  return (
    <main className="wrap cabinet office">
      <div className="welcome">
        <div>
          <small>Кабинет представителя</small>
          <h1>{school.institution__short_name || school.institution__name}</h1>
          {user.schools.length > 1 && (
            <select
              aria-label="Учреждение"
              value={school.institution_id}
              onChange={(e) => choose(+e.target.value)}
            >
              {user.schools.map((s) => (
                <option key={s.institution_id} value={s.institution_id}>
                  {s.institution__name}
                </option>
              ))}
            </select>
          )}
          <button onClick={() => open(school.institution_id)}>
            Страница учреждения <ArrowUpRight />
          </button>
        </div>
      </div>
      <Workspace
        key={school.institution_id}
        id={school.institution_id}
        name={school.institution__name}
      />
    </main>
  );
}
function Workspace({ id, name }: { id: number; name: string }) {
  const { send, go } = useCatalog();
  const [draft, revise] = useState<Data["history"][number]>();
  const [tab, set] = useState<Section>("school"),
    [data, load] = useState<Data>(),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [note, tell] = useState("");
  const url = "/api/office/" + id + "/";
  async function request(body?: FormData) {
    wait(true);
    fail("");
    tell("");
    try {
      const res = await fetch(
        url,
        body
          ? { method: "POST", headers: { "X-CSRFToken": data!.csrf }, body }
          : { cache: "no-store" },
      );
      const result = await res.json();
      if (!res.ok) {
        if (res.status === 403) load(undefined);
        fail(result.error);
        return false;
      }
      load(result);
      if (body)
        tell(
          body.has("review")
            ? "Ответ передан на модерацию."
            : body.has("thread")
              ? "Обращение обновлено."
              : "Заявка №" + result.history[0].id + " отправлена на модерацию.",
        );
      return true;
    } catch {
      fail("Не удалось получить данные. Попробуйте ещё раз.");
      return false;
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    void request();
  }, [id]);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    if (await request(new FormData(form))) {
      form.reset();
      if (draft) {
        revise(undefined);
        set("history");
      }
    }
  }
  const counts = {
    threads: data?.threads.filter((t) => t.status === "new").length,
    history: data?.history.filter((h) =>
      ["submitted", "review"].includes(h.status),
    ).length,
  };
  return (
    <div className="dashboard">
      <aside>
        {menu.map(([key, label, Icon]) => (
          <button
            key={key}
            disabled={busy}
            aria-pressed={tab === key}
            onClick={() => {
              revise(undefined);
              set(key);
              tell("");
              fail("");
            }}
          >
            <Icon />
            {label}
            {(key === "threads" || key === "history") && (
              <small>{counts[key]}</small>
            )}
          </button>
        ))}
        <button
          onClick={async () => {
            if (await send("logout")) go("top");
          }}
        >
          <LogOut />
          Выйти
        </button>
      </aside>
      <section className="panel" aria-busy={busy}>
        <div className="officeTitle">
          <h2 aria-live="polite" aria-atomic="true">
            {title(tab)}
          </h2>
          <button
            aria-label="Обновить"
            disabled={busy}
            onClick={() => request()}
          >
            <RefreshCw />
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
        {note && <p role="status">{note}</p>}
        {!data && busy && <p>Загружаем данные…</p>}
        {data &&
          (tab === "reviews" ? (
            <>
              {!data.reviews.length && <p>Пока нет опубликованных отзывов.</p>}
              {data.reviews.map((r) => (
                <div key={r.id}>
                  <Reviews reviews={[r]} name={name} office />
                  {!r.replies.some(
                    (x) => x.status === "pending" || x.status === "published",
                  ) && (
                    <form className="fields" onSubmit={submit}>
                      <input type="hidden" name="action" value="reviewReply" />
                      <input type="hidden" name="review" value={r.id} />
                      <label>
                        Публичная подпись
                        <input
                          name="signature"
                          required
                          maxLength={80}
                          placeholder="Имя и должность"
                        />
                      </label>
                      <label>
                        Ответ на отзыв
                        <textarea name="text" required maxLength={3000} />
                      </label>
                      <button className="primary" disabled={busy}>
                        Отправить на модерацию
                      </button>
                    </form>
                  )}
                </div>
              ))}
            </>
          ) : tab === "threads" ? (
            <InboxList data={data} busy={busy} submit={submit} />
          ) : tab === "history" ? (
            <HistoryList
              data={data}
              edit={(h) => {
                revise(h);
                set(h.kind);
                tell("");
                fail("");
              }}
            />
          ) : (
            <>
              {tab === "school" && <h3>{name}</h3>}
              <p>Изменения появятся на сайте после проверки модератором.</p>
              <Editor
                draft={draft}
                key={tab}
                kind={tab}
                data={data}
                submit={submit}
                busy={busy}
              />
            </>
          ))}
      </section>
    </div>
  );
}
type Props = {
  data: Data;
  busy: boolean;
  submit: (e: FormEvent<HTMLFormElement>) => void;
};
function InboxList({ data, busy, submit }: Props) {
  if (!data.threads.length)
    return <p>Пока нет обращений. Здесь появятся вопросы абитуриентов.</p>;
  return (
    <>
      {data.threads.map((t) => (
        <details key={t.id}>
          <summary>
            {t.subject} <span>{states[t.status]}</span>
          </summary>
          {t.messages.map((m, i) => (
            <div className="officeMessage" key={i}>
              <strong>
                {m.author_id === t.applicant ? t.sender : "Представитель"} ·{" "}
                {date(m.created_at)}
              </strong>
              <p>{m.text}</p>
            </div>
          ))}
          {t.status !== "closed" && (
            <form key={t.status} className="fields" onSubmit={submit}>
              <input type="hidden" name="action" value="reply" />
              <input type="hidden" name="thread" value={t.id} />
              <label>
                Ответ
                <textarea
                  rows={4}
                  maxLength={5000}
                  name="text"
                  placeholder="Напишите абитуриенту"
                />
              </label>
              <label>
                Статус
                <select name="status" defaultValue="answered">
                  {["answered", "processing", "clarification", "closed"].map(
                    (s) => (
                      <option key={s} value={s}>
                        {states[s]}
                      </option>
                    ),
                  )}
                </select>
              </label>
              <small>
                Ответ появится в кабинете абитуриента. Закрытое обращение нельзя
                изменить.
              </small>
              <button className="primary" disabled={busy}>
                Сохранить и отправить
              </button>
            </form>
          )}
        </details>
      ))}
    </>
  );
}
function HistoryList({
  data,
  edit,
}: {
  data: Data;
  edit: (h: Data["history"][number]) => void;
}) {
  function describe(key: string, value: string): string {
    if (Array.isArray(value))
      return value.map((v) => describe("building", v)).join(", ");
    if (key === "building")
      return String(
        data.rows.campus.find((b) => b.id === Number(value))?.address || value,
      );
    const lists: Record<string, Option[]> = {
      feature: data.features,
      specialty: data.specialties,
      location: data.cities,
    };
    if (lists[key])
      return lists[key].find((o) => o.id === Number(value))?.name || value;
    if (key === "available")
      return value === "yes" ? "Есть" : value === "no" ? "Нет" : "Нет данных";
    if (key === "dormitory") return value ? "Да" : "Нет";
    return value;
  }
  if (!data.history.length)
    return <p>Здесь появятся отправленные заявки и решения модератора.</p>;
  return (
    <>
      {data.history.map((h) => (
        <details key={h.id}>
          <summary>
            №{h.id} · {title(h.kind)} · {date(h.date)}{" "}
            <span>{states[h.status]}</span>
          </summary>
          {Object.entries(h.values || {}).map(
            ([k, v]) =>
              describe(k, v) && (
                <p key={k}>
                  <strong>{fields[k] || k}</strong> · {describe(k, v)}
                </p>
              ),
          )}
          {h.revision && <p>Исправление заявки №{h.revision}</p>}
          {h.notes.map((n, i) => n && <p key={i}>Модератор · {n}</p>)}
          {h.status === "revision" &&
            !data.history.some((x) => x.revision === h.id) && (
              <button className="primary" onClick={() => edit(h)}>
                Исправить и отправить повторно
              </button>
            )}
        </details>
      ))}
    </>
  );
}
export const fields: Record<string, string> = {
  description: "Об учреждении",
  support: "Условия обучения и поддержка",
  address: "Адрес",
  website: "Сайт",
  department: "Подразделение",
  email: "Электронная почта",
  phone: "Телефон",
  hours: "Часы работы",
  name: "Название корпуса",
  location: "Город",
  latitude: "Широта",
  longitude: "Долгота",
  dormitory: "Общежитие",
  building: "Корпус",
  feature: "Условие",
  available: "Наличие",
  notes: "Подробности",
  source: "Источник",
  checked_on: "Дата проверки",
  specialty: "Специальность",
  new_specialty: "Или предложите новую специальность",
  buildings: "Корпуса",
  alt: "Описание фотографии",
};
function Editor({
  kind,
  data,
  busy,
  submit,
  draft,
}: Props & { kind: Kind; draft?: Data["history"][number] }) {
  const rows = data.rows[kind];
  const [id, pick] = useState(
    draft?.target ?? (kind === "photo" ? 0 : rows[0]?.id || 0),
  );
  const values = draft?.values;
  const row: Row | undefined = values
    ? {
        ...values,
        id,
        buildings: Array.isArray(values.buildings)
          ? values.buildings.map(Number)
          : [],
        available:
          values.available === "unknown" ? "" : values.available === "yes",
      }
    : rows.find((r) => r.id === id);
  const campuses = data.rows.campus.map((b) => ({
    id: b.id,
    name: [b.name, b.address].filter(Boolean).join(" · "),
  }));
  function label(r: Row) {
    if (kind === "program")
      return data.specialties.find((x) => x.id === r.specialty)?.name;
    if (kind === "access")
      return (
        campuses.find((x) => x.id === r.building)?.name +
        " · " +
        data.features.find((x) => x.id === r.feature)?.name
      );
    return String(r.department || r.name || r.address || r.alt);
  }
  function input(k: string, type = "text", required = false) {
    return (
      <label>
        {fields[k]}
        <input
          name={k}
          type={type}
          required={required}
          step={type === "number" ? "any" : undefined}
          defaultValue={String(row?.[k] ?? "")}
        />
      </label>
    );
  }
  function area(k: string) {
    return (
      <label>
        {fields[k]}
        <textarea name={k} rows={4} defaultValue={String(row?.[k] ?? "")} />
      </label>
    );
  }
  function list(k: string, options: Option[]) {
    return (
      <label>
        {fields[k]}
        <select
          required={k !== "specialty"}
          name={k}
          defaultValue={String(row?.[k] ?? "")}
        >
          <option value="">Выберите из списка</option>
          {options.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <>
      {!draft && kind !== "school" && kind !== "photo" && (
        <div className="officePick">
          <select
            aria-label="Редактируемая запись"
            value={id}
            onChange={(e) => pick(+e.target.value)}
          >
            <option value="0">Новая запись</option>
            {rows.map((r) => (
              <option key={r.id} value={r.id}>
                {label(r)}
              </option>
            ))}
          </select>
          <button type="button" onClick={() => pick(0)}>
            <Plus />
            Добавить
          </button>
        </div>
      )}
      <form className="fields" key={id} onSubmit={submit}>
        {draft && (
          <>
            <input type="hidden" name="revision" value={draft.id} />
            <strong>
              Доработка №{draft.id} · {draft.notes.join(" ")}
            </strong>
            <small>
              Проверьте все поля перед отправкой. Загружена предыдущая версия
              заявки.{kind === "photo" ? " Выберите файл заново." : ""}
            </small>
          </>
        )}
        <input type="hidden" name="kind" value={kind} />
        <input type="hidden" name="id" value={id} />
        {kind === "school" && (
          <>
            {area("description")}
            {area("support")}
            {input("address")}
            {input("website", "url")}
          </>
        )}
        {kind === "contact" && (
          <>
            {input("department", "text", true)}
            <small>Укажите телефон или электронную почту.</small>
            {input("phone", "tel")}
            {input("email", "email")}
            {input("hours")}
          </>
        )}
        {kind === "campus" && (
          <>
            {input("name")}
            {list("location", data.cities)}
            {input("address", "text", true)}
            <div className="coordinatePair">
              {input("latitude", "number")}
              {input("longitude", "number")}
            </div>
            <fieldset>
              <label>
                <input
                  type="checkbox"
                  name="dormitory"
                  defaultChecked={!!row?.dormitory}
                />
                Общежитие
              </label>
            </fieldset>
          </>
        )}
        {kind === "program" && (
          <>
            {list("specialty", data.specialties)}
            {input("new_specialty")}
            <fieldset>
              <legend>Корпуса для занятий</legend>
              {campuses.map((b) => (
                <label key={b.id}>
                  <input
                    type="checkbox"
                    name="buildings"
                    value={b.id}
                    defaultChecked={
                      Array.isArray(row?.buildings) &&
                      row.buildings.includes(b.id)
                    }
                  />
                  {b.name}
                </label>
              ))}
            </fieldset>
          </>
        )}
        {kind === "access" && (
          <>
            {list("building", campuses)}
            {list("feature", data.features)}
            <label>
              Наличие
              <select
                name="available"
                defaultValue={
                  row?.available === true
                    ? "yes"
                    : row?.available === false
                      ? "no"
                      : "unknown"
                }
              >
                <option value="unknown">Нет данных</option>
                <option value="yes">Есть</option>
                <option value="no">Нет</option>
              </select>
            </label>
            {area("notes")}
            {input("source")}
            {input("checked_on", "date")}
          </>
        )}
        {kind === "photo" && (
          <>
            {list("building", campuses)}
            <label>
              Фотография корпуса или инфраструктуры
              <input
                name="image"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                required
              />
            </label>
            <small>JPEG, PNG или WebP до 5 МБ и 20 Мп</small>
            {input("alt", "text", true)}
          </>
        )}
        <button disabled={busy} className="primary">
          {busy ? "Отправляем…" : "Отправить на модерацию"}
        </button>
      </form>
    </>
  );
}
