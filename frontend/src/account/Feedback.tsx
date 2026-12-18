import { Field } from "../ui/Field";
import { useState } from "react";
import { MessageCircle, Send } from "lucide-react";
import { useCatalog } from "../catalog/CatalogProvider";
export default function Feedback({ id, title }: { id: number; title: string }) {
  const { user, ask, send, busy } = useCatalog();
  const [mode, set] = useState(""),
    [note, notify] = useState("");
  const inquiry = mode === "inquiry";
  function start(action: string) {
    set(action);
    if (!user) {
      ask("login");
      return;
    }
    notify("");
  }
  return (
    <section className="feedback" id="feedback">
      <h2>Связаться с учреждением</h2>
      <p>
        Вопросы сохраняются в системе для представителей {title}. Отзывы
        проходят модерацию.
      </p>
      <div className="tools">
        <button onClick={() => start("inquiry")}>
          <Send />
          Задать вопрос
        </button>
        <button onClick={() => start("comment")}>
          <MessageCircle />
          Оставить отзыв
        </button>
      </div>
      {mode && user && (
        <form
          key={mode}
          className="fields"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await send(mode, new FormData(e.currentTarget))) {
              set("");
              notify(
                inquiry
                  ? "Обращение сохранено в личном кабинете."
                  : "Отзыв передан на модерацию.",
              );
            }
          }}
        >
          <input type="hidden" name="institution" value={id} />
          {inquiry && (
            <>
              <small>
                К обращению будут приложены имя и почта из профиля. Письмо по
                электронной почте не отправляется.
              </small>
              <Field label="Тема" name="subject" required maxLength={200} />
            </>
          )}
          <label>
            {inquiry ? "Ваш вопрос" : "Ваш отзыв"}
            <textarea
              name="text"
              placeholder={
                inquiry ? "Что вы хотите уточнить?" : "Расскажите о своём опыте"
              }
              rows={4}
              maxLength={3000}
              required
            />
          </label>
          <small>Не указывайте диагнозы и личные данные в тексте.</small>
          <button className="primary" disabled={busy}>
            {inquiry ? "Отправить обращение" : "Отправить на модерацию"}
          </button>
        </form>
      )}
      <p role="status">{note}</p>
    </section>
  );
}
