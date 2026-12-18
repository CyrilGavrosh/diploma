import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Eye, X, Check, RotateCcw, Type, MousePointer2 } from "lucide-react";
import { useCatalog } from "../catalog/CatalogProvider";
import {
  applyDisplay,
  defaults,
  guestSettings,
  storageKey,
  themes,
  type Display,
} from "./display";

const switches = [
  ["spacious", "Увеличить интервалы"],
  ["underline_links", "Подчеркнуть ссылки"],
  ["reduce_motion", "Уменьшить движение"],
] as const;
export default function DisplayPanel() {
  const { user, send, busy, problem } = useCatalog();
  const [guest, saveGuest] = useState(guestSettings);
  const [draft, set] = useState<Display | null>(null);
  const [notice, notify] = useState("");
  const saved = user?.display ?? guest;
  const settings = draft ?? saved;
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => applyDisplay(settings), [settings]);
  function update(patch: Partial<Display>) {
    set({ ...settings, ...patch });
  }
  async function save() {
    if (user) {
      const data = new FormData();
      for (const [key, value] of Object.entries(settings))
        data.set(key, String(value));
      if (!(await send("display", data))) return;
    } else {
      saveGuest(settings);
      try {
        localStorage.setItem(storageKey, JSON.stringify(settings));
      } catch {
        notify(
          "Браузер запрещает хранение. Настройки применены до перезагрузки.",
        );
        return;
      }
    }
    dialog.current?.close();
  }
  return (
    <>
      <button
        className="displayTrigger"
        title="Настройки доступности"
        aria-label="Настройки доступности"
        aria-haspopup="dialog"
        onClick={() => {
          notify("");
          set(saved);
          dialog.current?.showModal();
        }}
      >
        <Eye />
      </button>
      {createPortal(
        <dialog
          className="displayPanel"
          ref={dialog}
          aria-labelledby="display-heading"
          onClose={() => set(null)}
        >
          <div className="displayHead">
            <h2 id="display-heading">Доступность</h2>
            <button
              aria-label="Закрыть без сохранения"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          </div>
          <div className="displayBody">
            <p>
              Проверьте изменения сразу.{" "}
              {user
                ? "Выбор сохранится в профиле."
                : "Выбор сохранится в этом браузере."}
            </p>
            <fieldset>
              <legend>Цветовая схема</legend>
              <div className="palettes">
                {Object.entries(themes).map(([key, [label, bg, fg]]) => (
                  <button
                    key={key}
                    aria-pressed={key === settings.theme}
                    onClick={() => update({ theme: key as Display["theme"] })}
                  >
                    <span aria-hidden style={{ background: bg, color: fg }}>
                      Аа
                    </span>
                    {label}
                    {key === settings.theme && <Check />}
                  </button>
                ))}
              </div>
            </fieldset>
            {(["font_percent", "interface_percent"] as const).map((key) => (
              <fieldset key={key}>
                <legend>
                  {key === "font_percent" ? (
                    <>
                      <Type />
                      Размер текста
                    </>
                  ) : (
                    <>
                      <MousePointer2 />
                      Размер элементов
                    </>
                  )}
                </legend>
                <div className="sizeOptions">
                  {(key === "font_percent"
                    ? [100, 125, 150, 175, 200]
                    : [100, 125, 150]
                  ).map((n) => (
                    <button
                      key={n}
                      aria-pressed={settings[key] === n}
                      onClick={() => update({ [key]: n })}
                    >
                      {n}%
                    </button>
                  ))}
                </div>
              </fieldset>
            ))}
            <div className="readingOptions">
              {switches.map(([key, label]) => (
                <label key={key}>
                  {label}
                  <input
                    type="checkbox"
                    role="switch"
                    checked={settings[key]}
                    onChange={(e) => update({ [key]: e.target.checked })}
                  />
                </label>
              ))}
            </div>
            {notice && <p role="status">{notice}</p>}
            {user && problem && <p role="alert">{problem}</p>}
          </div>
          <div className="displayFoot">
            <button onClick={() => set(defaults)}>
              <RotateCcw />
              Сбросить
            </button>
            <button className="primary" disabled={busy} onClick={save}>
              Применить
            </button>
          </div>
        </dialog>,
        document.body,
      )}
    </>
  );
}
