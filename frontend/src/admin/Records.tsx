import UserAccess, { type Access, commands } from "./UserAccess";
import { useState } from "react";
import { Search, Plus, ChevronRight, ArrowLeft, Trash2 } from "lucide-react";
import { useResource } from "../ui/useResource";
import { useCatalog } from "../catalog/CatalogProvider";
import { fields, states } from "../account/Office";

const labels: Record<string, string> = {
  ...fields,
  name: "Название",
  username: "Логин",
  title: "Название",
  institution: "Учреждение",
  institutions: "Учреждения",
  active: "Вход разрешён",
  role: "Роль пользователя",
  moderator: "Модератор (отдельное право)",
  schools: "Представитель учреждений",
  first_name: "Имя",
  last_name: "Фамилия",
  short_name: "Краткое название",
  kind: "Тип учреждения",
  city: "Город",
  published: "Опубликовать",
  code: "Код",
  field: "Направление",
  archived: "В архиве",
  program: "Программа",
  mode: "Форма обучения",
  year: "Год",
  months: "Срок обучения в месяцах",
  profiles: "Профили обучения",
  requirements: "Требования",
  region: "Регион",
  number: "Номер документа",
  adopted: "Дата принятия",
  url: "Официальная ссылка",
  current: "Действует",
  status: "Статус",
  description: "Описание",
};
const statuses: Record<string, string> = {
  ...states,
  published: "Опубликован",
  pending: "На проверке",
  accepted: "Принята",
  dismissed: "Отклонена",
  deleted: "Удалён",
  unknown: "Нет данных",
  true: "Да",
  false: "Нет",
};
type List = {
  count: number;
  pages: number;
  page: number;
  canAdd: boolean;
  rows: { id: number; labels: string[] }[];
};
type Field = {
  key: string;
  type: string;
  value: string | string[] | boolean;
  required: boolean;
  options: [string, string][];
};
type Detail = {
  csrf: string;
  version: string;
  fields: Field[];
  content: string;
  locked: boolean;
  access?: Access;
};

export default function Records({
  resource,
  version,
}: {
  resource: string;
  version: number;
}) {
  const [q, search] = useState(""),
    [page, jump] = useState(1),
    [id, edit] = useState<number>(),
    [revision, renew] = useState(0),
    [notice, tell] = useState("");
  const url = "/api/manage/" + resource + "/";
  const { data, error } = useResource<List>(
    url + "?page=" + page + "&q=" + encodeURIComponent(q),
    version + revision,
  );
  function open(next?: number) {
    edit(next);
    tell("");
  }

  if (id !== undefined)
    return (
      <Editor
        url={url + id + "/"}
        id={id}
        resource={resource}
        deletable={resource !== "users" && !!data?.canAdd && !!id}
        close={(message) => {
          open();
          if (message) {
            tell(message);
            renew((n) => n + 1);
          }
        }}
      />
    );
  return (
    <>
      <div className="adminTools">
        <div className="inputShell">
          <Search />
          <input
            placeholder="Поиск по разделу"
            aria-label="Поиск по разделу"
            type="search"
            value={q}
            onChange={(e) => {
              search(e.target.value);
              jump(1);
            }}
          />
        </div>
        {data?.canAdd && (
          <button className="primary" onClick={() => open(0)}>
            <Plus />
            {resource === "users" ? "Создать пользователя" : "Добавить"}
          </button>
        )}
      </div>
      {notice && <p role="status">{notice}</p>}
      {!data ? (
        <p>{error || "Загрузка…"}</p>
      ) : (
        <>
          {" "}
          <p>Записей · {data.count}</p>
          {data.rows.map(({ id, labels: [name, sub, status] }) => {
            const content = (
              <>
                <div>
                  <strong>{name}</strong>
                  <small>{sub}</small>
                </div>
                {status && (
                  <span data-access={resource === "users" ? status : undefined}>
                    {resource === "users" ? status : statuses[status] || status}
                  </span>
                )}
              </>
            );
            return resource === "log" ? (
              <div className="adminRow" key={id}>
                {content}
              </div>
            ) : (
              <button className="adminRow" key={id} onClick={() => open(id)}>
                {content}
                <ChevronRight />
              </button>
            );
          })}
          {!data.count && (
            <div className="modEmpty">
              <h3>{q ? "Совпадений нет" : "Записей пока нет"}</h3>
              {q && <button onClick={() => search("")}>Сбросить поиск</button>}
            </div>
          )}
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
      )}{" "}
    </>
  );
}

function Control({
  field: f,
  onRole,
}: {
  field: Field;
  onRole: (v: string) => void;
}) {
  const label = labels[f.key] || f.key;
  const props = {
    name: f.key,
    required: f.required,
    defaultValue: f.value as string | string[],
  };
  if (f.key === "active")
    return f.value ? <input type="hidden" name="active" value="on" /> : null;
  if (f.type === "checkbox")
    return (
      <fieldset>
        <label>
          <input name={f.key} type="checkbox" defaultChecked={!!f.value} />
          {label}
        </label>
      </fieldset>
    );
  if (f.type === "multiple")
    return (
      <fieldset>
        <legend>{label}</legend>
        <div className="adminChoices">
          {f.options.map(([value, name]) => (
            <label key={value}>
              <input
                type="checkbox"
                name={f.key}
                value={value}
                defaultChecked={
                  Array.isArray(f.value) && f.value.includes(value)
                }
              />
              {name}
            </label>
          ))}
          {!f.options.length && <small>Нет доступных записей</small>}
        </div>
      </fieldset>
    );
  return (
    <label>
      {label}
      {f.required ? " *" : ""}
      {f.type === "textarea" ? (
        <textarea {...props} rows={4} />
      ) : f.type === "select" ? (
        <select
          {...props}
          onChange={
            f.key === "role" ? (e) => onRole(e.target.value) : undefined
          }
        >
          <option value="">Выберите значение</option>
          {f.options.map(([v, n]) => (
            <option key={v} value={v}>
              {f.key === "status" || f.key === "available"
                ? statuses[v] || n
                : n}
            </option>
          ))}
        </select>
      ) : (
        <input
          {...props}
          type={f.type}
          step={f.type === "number" ? "any" : undefined}
        />
      )}
    </label>
  );
}

function Editor({
  url,
  id,
  resource,
  deletable,
  close,
}: {
  url: string;
  id: number;
  resource: string;
  deletable: boolean;
  close: (message?: string) => void;
}) {
  const { data, error } = useResource<Detail>(url, 0);
  const { refreshCatalog } = useCatalog();
  const [role, setRole] = useState<string>();
  const [busy, wait] = useState(false),
    [problem, fail] = useState("");
  async function save(body: FormData, remove = false, action = "") {
    if (!data || busy) return;
    if (
      remove &&
      !window.confirm(
        "Удалить запись №" + id + "? Это действие нельзя отменить.",
      )
    )
      return;
    if (
      resource === "users" &&
      !window.confirm(
        action
          ? commands[action].confirm
          : !id
            ? "Создать аккаунт и отправить приглашение на " +
              body.get("email") +
              "?"
            : "Сохранить изменения? При смене роли пользователь выйдет со всех устройств.",
      )
    )
      return;
    wait(true);
    fail("");
    body.set("version", data.version);
    if (action) body.set("action", action);
    if (remove) body.set("action", "delete");
    try {
      const res = await fetch(url, {
        method: "POST",
        body,
        headers: { "X-CSRFToken": data.csrf },
      });
      const result = await res.json();
      if (!res.ok) {
        fail(result.error);
        return;
      }
      refreshCatalog();
      close(
        result.message || (remove ? "Запись удалена." : "Изменения сохранены."),
      );
    } catch {
      fail("Ошибка соединения. Обновите страницу.");
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <button disabled={busy} onClick={() => close()}>
        <ArrowLeft />К списку
      </button>
      <h3>
        {resource === "users"
          ? id
            ? "Управление пользователем"
            : "Создание пользователя"
          : id
            ? "Редактирование · №" + id
            : "Новая запись"}
      </h3>
      {error && <p role="alert">{error}</p>}
      {data && (
        <>
          {resource === "photos" && id > 0 && (
            <img
              className="modPhoto"
              src={"/api/manage/image/" + id + "/"}
              alt="Фотография корпуса"
            />
          )}
          {data.content && <p className="modInfo">{data.content}</p>}
          {resource === "schools" && (
            <p>
              Для нового учреждения сохраните скрытую карточку, добавьте корпус
              и включите публикацию.
            </p>
          )}
          {data.access && (
            <UserAccess
              access={data.access}
              busy={busy}
              run={(action) => save(new FormData(), false, action)}
            />
          )}
          {resource === "users" && !id && (
            <p className="modInfo">
              На почту придёт приглашение со ссылкой на 24 часа. Пользователь
              сам задаст пароль. До активации вход закрыт.
            </p>
          )}
          {resource === "users" && !data.locked && (
            <p>
              У пользователя одна роль. При смене роли прежний доступ и
              назначения представителя снимаются.
            </p>
          )}
          {problem && data.locked && <p role="alert">{problem}</p>}
          {data.locked ? (
            data.access?.actions.length ? null : (
              <p>
                Для своей, служебной или ещё не подтверждённой учётной записи
                изменение прав недоступно.
              </p>
            )
          ) : (
            <form
              className="fields"
              onSubmit={(e) => {
                e.preventDefault();
                void save(new FormData(e.currentTarget));
              }}
            >
              {data.fields
                .filter(
                  (f) =>
                    f.key !== "schools" ||
                    (role ??
                      data.fields.find((v) => v.key === "role")?.value) ===
                      "representative",
                )
                .map((f) => (
                  <Control key={f.key} field={f} onRole={setRole} />
                ))}
              {resource === "photos" && (
                <label>
                  Фотография до 5 МБ
                  <input
                    type="file"
                    name="image"
                    required={!id}
                    accept="image/jpeg,image/png,image/webp"
                  />
                </label>
              )}
              {problem && <p role="alert">{problem}</p>}
              <div className="adminTools">
                {deletable && (
                  <button
                    type="button"
                    className="remove"
                    disabled={busy}
                    onClick={() => save(new FormData(), true)}
                  >
                    <Trash2 />
                    Удалить
                  </button>
                )}
                <button disabled={busy} className="primary">
                  {busy
                    ? "Сохраняем…"
                    : resource === "users" && !id
                      ? "Создать и пригласить"
                      : "Сохранить"}
                </button>
              </div>
            </form>
          )}
        </>
      )}
    </>
  );
}
