import { useEffect, useState } from "react";
import {
  Inbox,
  History,
  LogOut,
  Building2,
  ClipboardList,
  SearchX,
  RefreshCw,
  Search,
  ChevronRight,
  ArrowLeft,
  Check,
  X,
  Undo2,
  ShieldCheck,
  ArrowUpRight,
  Image as Picture,
} from "lucide-react";
import { useCatalog } from "../catalog/CatalogProvider";
import { states, fields, title } from "./Office";
import "./moderation.css";

type Item = {
  id: number;
  school: string;
  author: string;
  kind: string;
  status: string;
  date: string;
  added: boolean;
  revision?: number;
};
type Queue = {
  pending: number;
  history: number;
  rows: Item[];
  page: number;
  pages: number;
};
type Detail = Item & {
  csrf: string;
  fullName: string;
  institution: number;
  verified: string | null;
  updated: string;
  website: string;
  own: boolean;
  warning: string;
  fields: { key: string; before: string; now: string; after: string }[];
  reviews: {
    author__username: string;
    created_at: string;
    decision: string;
    notes: string;
  }[];
};
const api = "/api/moderation/";
const when = (time: string) =>
  new Date(time).toLocaleString("ru-RU", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
const decisions = [
  ["approved", "Одобрить", Check],
  ["revision", "На доработку", Undo2],
  ["rejected", "Отклонить", X],
] as const;
const kinds = ["school", "contact", "campus", "program", "access", "photo"];
const pending = (item: Item) => ["submitted", "review"].includes(item.status);
function useResource<T>(
  url: string,
  version: number,
): { data?: T; error?: string } {
  const [result, set] = useState<{ url: string; data?: T; error?: string }>();
  useEffect(() => {
    const controller = new AbortController();
    fetch(url, { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        if (!response.ok)
          throw Error(
            response.status === 403
              ? "Нет доступа к модерации."
              : "Не удалось загрузить данные. Обновите страницу.",
          );
        const data = await response.json();
        if (!controller.signal.aborted) set({ url, data });
      })
      .catch((e) => {
        if (!controller.signal.aborted) set({ url, error: e.message });
      });
    return () => controller.abort();
  }, [url, version]);
  return result?.url === url ? result : {};
}
export default function Moderation({ office }: { office?: () => void }) {
  const { send, go } = useCatalog();
  const [history, archive] = useState(false),
    [page, jump] = useState(1),
    [kind, filter] = useState(""),
    [status, choose] = useState(""),
    [q, search] = useState(""),
    [id, select] = useState(0),
    [version, refresh] = useState(0),
    [notice, tell] = useState("");
  const params = new URLSearchParams({
    history: history ? "1" : "0",
    page: String(page),
    kind,
    status,
    q,
  });
  const { data, error } = useResource<Queue>(api + "?" + params, version);
  const filtered = Boolean(q || kind || status);
  const empty =
    !filtered && data && (history ? data.history : data.pending) === 0;
  function reset() {
    search("");
    filter("");
    choose("");
    jump(1);
  }
  function tab(value: boolean) {
    archive(value);
    reset();
    select(0);
    tell("");
  }
  function back(message = "") {
    select(0);
    tell(message);
    refresh((v) => v + 1);
  }
  return (
    <main className="wrap cabinet office moderation">
      <div className="welcome">
        <div>
          <small>
            <ShieldCheck /> Кабинет модератора
          </small>
          <h1>Проверка изменений</h1>
          <div className="modStats">
            <strong>{data?.pending ?? "…"} в очереди</strong>
            <span>{data?.history ?? "…"} в истории</span>
          </div>
        </div>
      </div>
      <div className="dashboard">
        <aside>
          <button aria-pressed={!history} onClick={() => tab(false)}>
            <Inbox />
            Очередь <small>{data?.pending}</small>
          </button>
          <button aria-pressed={history} onClick={() => tab(true)}>
            <History />
            История решений
          </button>
          {office && (
            <button onClick={office}>
              <Building2 />
              Учреждение
            </button>
          )}
          <button
            onClick={async () => {
              if (await send("logout")) go("top");
            }}
          >
            <LogOut />
            Выйти
          </button>
        </aside>
        <section className="panel">
          {id ? (
            <Review key={id} id={id} back={back} />
          ) : (
            <>
              <div className="officeTitle">
                <h2>{history ? "История решений" : "Очередь заявок"}</h2>
                <button
                  aria-label="Обновить"
                  onClick={() => refresh((v) => v + 1)}
                >
                  <RefreshCw />
                </button>
              </div>
              {notice && <p role="status">{notice}</p>}
              {!empty && (
                <div className="modFilters">
                  <div className="inputShell">
                    <Search />
                    <input
                      type="search"
                      aria-label="Поиск заявок"
                      placeholder="Вуз, автор или номер"
                      value={q}
                      onChange={(e) => {
                        search(e.target.value);
                        jump(1);
                      }}
                    />
                  </div>
                  <select
                    aria-label="Раздел"
                    value={kind}
                    onChange={(e) => {
                      filter(e.target.value);
                      jump(1);
                    }}
                  >
                    <option value="">Все разделы</option>
                    {kinds.map((k) => (
                      <option key={k} value={k}>
                        {title(k)}
                      </option>
                    ))}
                  </select>
                  {history && (
                    <select
                      aria-label="Решение"
                      value={status}
                      onChange={(e) => {
                        choose(e.target.value);
                        jump(1);
                      }}
                    >
                      <option value="">Все решения</option>
                      {decisions.map(([k]) => (
                        <option key={k} value={k}>
                          {states[k]}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}
              {error ? (
                <p role="alert">{error}</p>
              ) : !data ? (
                <p>Загружаем заявки…</p>
              ) : (
                <>
                  {!data.rows.length && (
                    <EmptyModeration
                      filtered={filtered}
                      history={history}
                      reset={reset}
                      switchTab={() => tab(!history)}
                      hasHistory={data.history > 0}
                      refresh={() => refresh((v) => v + 1)}
                    />
                  )}
                  {data.rows.map((item) => (
                    <button
                      className="modRow"
                      key={item.id}
                      onClick={() => {
                        select(item.id);
                        tell("");
                      }}
                    >
                      <span>
                        {item.kind === "photo" ? <Picture /> : <Inbox />}
                      </span>
                      <div>
                        <strong>
                          {item.school} · {title(item.kind)}
                        </strong>
                        <small>
                          №{item.id} · {item.author} · {when(item.date)}
                        </small>
                      </div>
                      <b data-state={item.status}>
                        {pending(item)
                          ? item.revision
                            ? "Исправлено"
                            : item.added
                              ? "Добавление"
                              : "Изменение"
                          : states[item.status]}
                      </b>
                      <ChevronRight />
                    </button>
                  ))}
                  {data.pages > 1 && (
                    <div className="officeTitle">
                      <button
                        disabled={data.page <= 1}
                        onClick={() => jump(data.page - 1)}
                      >
                        Назад
                      </button>
                      {data.page} / {data.pages}
                      <button
                        disabled={data.page >= data.pages}
                        onClick={() => jump(data.page + 1)}
                      >
                        Далее
                      </button>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </section>
      </div>
    </main>
  );
}
function Review({
  id,
  back,
}: {
  id: number;
  back: (message?: string) => void;
}) {
  const [version, refresh] = useState(0);
  const url = api + id + "/";
  const { data: item, error } = useResource<Detail>(url, version);
  const [all, show] = useState(false),
    [photo, loaded] = useState(false);
  const changed =
    item?.fields.filter((f) => f.before !== f.after || f.now !== f.before) ??
    [];
  return (
    <>
      <div className="officeTitle">
        <button onClick={() => back()}>
          <ArrowLeft />К списку
        </button>
        <button
          aria-label="Обновить заявку"
          onClick={() => refresh((v) => v + 1)}
        >
          <RefreshCw />
        </button>
      </div>
      {error ? (
        <p role="alert">{error}</p>
      ) : !item ? (
        <p>Загружаем заявку…</p>
      ) : (
        <>
          <small>
            Заявка №{id} · {states[item.status]}{" "}
            {item.revision && "· Исправление №" + item.revision}
          </small>
          <h2>
            {title(item.kind)} · {item.school}
          </h2>
          <p>
            {item.fullName}
            <br />
            {item.author} · {when(item.date)}
          </p>
          <div className="modInfo">
            Карточка обновлена {when(item.updated)}.{" "}
            {item.verified
              ? "Последняя проверка " + when(item.verified)
              : "Дата проверки не указана."}
            <div>
              <a
                target="_blank"
                rel="noreferrer"
                href={"/institutions/" + item.institution}
              >
                Карточка учреждения <ArrowUpRight />
              </a>
              {/^https?:\/\//i.test(item.website) && (
                <a target="_blank" rel="noreferrer" href={item.website}>
                  Сайт учреждения <ArrowUpRight />
                </a>
              )}
            </div>
          </div>
          {item.fields
            .filter(
              (f) =>
                [
                  "building",
                  "feature",
                  "name",
                  "department",
                  "specialty",
                ].includes(f.key) &&
                f.before &&
                f.before === f.after,
            )
            .map((f) => (
              <p key={f.key}>
                <strong>{fields[f.key]}</strong> · {f.before}
              </p>
            ))}
          {item.warning && <p role="alert">{item.warning}</p>}
          {item.kind === "photo" && (
            <a
              href={"/api/preview/" + id + "/"}
              target="_blank"
              rel="noreferrer"
            >
              <img
                className="modPhoto"
                alt="Фотография для проверки"
                src={"/api/preview/" + id + "/"}
                onLoad={() => loaded(true)}
                onError={() => loaded(false)}
              />
              Открыть в полном размере
            </a>
          )}
          <div className="officeTitle">
            <h3>{item.added ? "Новая запись" : "Сравнение полей"}</h3>
            {!!changed.length && changed.length < item.fields.length && (
              <button aria-pressed={all} onClick={() => show(!all)}>
                {all ? "Только изменения" : "Все поля"}
              </button>
            )}
          </div>
          {!changed.length && !item.added && <p>Значения полей совпадают.</p>}
          {(all || !changed.length ? item.fields : changed).map((f) => (
            <div key={f.key} className="diff">
              <strong>{fields[f.key]}</strong>
              <div data-changed={f.before !== f.after}>
                <div>
                  <small>Было</small>
                  {f.before || "—"}
                </div>
                <div>
                  <small>
                    {item.status === "approved" ? "Стало" : "Предложено"}
                  </small>
                  {f.after || "—"}
                </div>
              </div>
              {f.now !== f.before && <p>Сейчас в базе · {f.now || "—"}</p>}
            </div>
          ))}
          {item.reviews.map((r, i) => (
            <div className="modInfo" key={i}>
              <strong>
                {states[r.decision]} · {r.author__username}
              </strong>
              <small>{when(r.created_at)}</small>
              <p>{r.notes}</p>
            </div>
          ))}
          {pending(item) &&
            (item.own ? (
              <p role="alert">
                Собственную заявку должен проверить другой модератор.
              </p>
            ) : (
              <Decision
                item={item}
                back={back}
                blocked={!!item.warning || (item.kind === "photo" && !photo)}
              />
            ))}
        </>
      )}
    </>
  );
}
function Decision({
  item,
  back,
  blocked,
}: {
  item: Detail;
  back: (s: string) => void;
  blocked: boolean;
}) {
  const [decision, pick] = useState(""),
    [notes, write] = useState(""),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const approve = decision === "approved";
  return (
    <form
      className="fields modDecision"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!decision || busy) return;
        wait(true);
        fail("");
        try {
          const res = await fetch(api + item.id + "/", {
            method: "POST",
            headers: { "X-CSRFToken": item.csrf },
            body: new URLSearchParams({ decision, notes }),
          });
          const result = await res.json();
          if (!res.ok) fail(result.error || "Не удалось сохранить решение.");
          else back("Заявка №" + item.id + " · " + states[decision]);
        } catch {
          fail("Проверьте соединение и обновите заявку.");
        } finally {
          wait(false);
        }
      }}
    >
      <h3>Решение модератора</h3>
      <div>
        {decisions.map(([key, label, Icon]) => (
          <button
            type="button"
            key={key}
            disabled={busy || (key === "approved" && blocked)}
            data-state={key}
            aria-pressed={decision === key}
            onClick={() => {
              pick(key);
              fail("");
            }}
          >
            <Icon />
            {label}
          </button>
        ))}
      </div>
      {decision && (
        <>
          <label>
            {approve
              ? "Комментарий представителю (необязательно)"
              : decision === "revision"
                ? "Что нужно исправить?"
                : "Причина отклонения"}
            <textarea
              required={!approve}
              maxLength={2000}
              rows={3}
              value={notes}
              onChange={(e) => write(e.target.value)}
            />
          </label>
          {approve && (
            <small>
              После подтверждения изменения будут применены к карточке
              учреждения.
            </small>
          )}
          {error && <p role="alert">{error}</p>}
          <button
            disabled={busy || (approve ? blocked : !notes.trim())}
            className="primary"
          >
            {busy
              ? "Сохраняем…"
              : approve
                ? "Одобрить и применить"
                : decision === "revision"
                  ? "Вернуть на доработку"
                  : "Подтвердить отклонение"}
          </button>
        </>
      )}
    </form>
  );
}

function EmptyModeration({
  filtered,
  history,
  reset,
  switchTab,
  hasHistory,
  refresh,
}: {
  filtered: boolean;
  history: boolean;
  reset: () => void;
  switchTab: () => void;
  hasHistory: boolean;
  refresh: () => void;
}) {
  const Graphic = filtered ? SearchX : history ? History : ClipboardList;
  const action = filtered ? reset : history || hasHistory ? switchTab : refresh;
  const Icon = filtered
    ? X
    : history
      ? Inbox
      : hasHistory
        ? History
        : RefreshCw;
  return (
    <div className="modEmpty">
      <div className="emptyArt" aria-hidden="true">
        <div>
          <Graphic />
        </div>
        {!filtered && !history && (
          <span>
            <Check />
          </span>
        )}
      </div>
      <h3>
        {filtered
          ? "Совпадений нет"
          : history
            ? "Решений пока нет"
            : "Нет заявок на проверку"}
      </h3>
      <p>
        {filtered
          ? "Измените запрос или сбросьте фильтры."
          : history
            ? "Здесь появятся проверенные заявки и комментарии модераторов."
            : "Здесь появятся изменения, которые представители учреждений отправят на проверку."}
      </p>
      <button onClick={action}>
        <Icon />
        {filtered
          ? "Сбросить фильтры"
          : history
            ? "К очереди"
            : hasHistory
              ? "История решений"
              : "Обновить очередь"}
      </button>
    </div>
  );
}
