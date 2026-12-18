import { useState } from "react";
import { Download } from "lucide-react";
import { useCatalog } from "../catalog/CatalogProvider";
type Result = {
  header: string[];
  rows: { row: number; values: string[]; error: string }[];
  inserted: number;
  updated: number;
  token: string;
};
const url = "/api/manage/excel/";
export default function Exchange() {
  const [file, set] = useState<File>(),
    [report, show] = useState<Result>(),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const { refreshCatalog } = useCatalog();
  async function submit() {
    if (!file || busy) return;
    wait(true);
    fail("");
    try {
      const { csrf } = await (await fetch("/api/account/")).json();
      const body = new FormData();
      body.set("file", file);
      if (report?.token) body.set("confirm", report.token);
      const res = await fetch(url, {
        method: "POST",
        body,
        headers: { "X-CSRFToken": csrf },
      });
      const result = await res.json();
      if (!res.ok) {
        fail(result.error);
        show(undefined);
        return;
      }
      show(result);
      if (!result.token) refreshCatalog();
    } catch {
      fail("Не удалось обработать файл. Проверьте формат XLSX.");
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <p>Скачайте текущую таблицу учреждений и используйте её как шаблон.</p>
      <a className="exportLink" href={url}>
        <Download />
        Скачать Excel
      </a>
      <div className="fields">
        <label>
          Таблица XLSX · до 500 строк и 5 МБ
          <input
            type="file"
            accept=".xlsx"
            disabled={busy}
            onChange={(e) => {
              set(e.target.files?.[0]);
              show(undefined);
              fail("");
            }}
          />
        </label>
        <small>
          Для добавления оставьте ID пустым. Для обновления укажите существующий
          ID. Тип, город и специальности должны быть в справочниках. Разделяйте
          специальности точкой с запятой.
        </small>
        <small>
          В таблице используются первый корпус и первый контакт. Адрес относится
          к учреждению. Специальности добавляются к существующим. Новые
          учреждения остаются скрытыми.
        </small>
        {error && <p role="alert">{error}</p>}
        {report && (
          <>
            <h3>{report.token ? "Предпросмотр" : "Импорт завершён"}</h3>
            <p>
              Добавление · {report.inserted} / Обновление · {report.updated} /
              Пропущено · {report.rows.filter((r) => r.error).length}
            </p>
            <div className="sheet">
              <table>
                <thead>
                  <tr>
                    {["Строка", "Проверка", ...report.header].map((name) => (
                      <th key={name}>{name}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {report.rows.map((r) => (
                    <tr key={r.row}>
                      <td>{r.row}</td>
                      <td className={r.error ? "remove" : ""}>
                        {r.error || "Готово"}
                      </td>
                      {r.values.map((v, i) => (
                        <td key={i}>{v}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        {(!report || report.token) && (
          <button
            className="primary"
            disabled={
              !file || busy || (!!report && !report.inserted && !report.updated)
            }
            onClick={submit}
          >
            {busy
              ? "Обработка…"
              : report
                ? "Импортировать корректные строки"
                : "Проверить файл"}
          </button>
        )}
      </div>
    </>
  );
}
