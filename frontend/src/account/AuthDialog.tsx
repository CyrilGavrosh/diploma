import { useEffect, useRef } from "react";
import { GraduationCap, X } from "lucide-react";
import { useCatalog } from "../catalog/CatalogProvider";
export default function AuthDialog() {
  const {
    prompt,
    ask,
    send,
    busy,
    problem,
    report,
    pending,
    remember,
    cabinet,
    page,
    ready,
  } = useCatalog();
  const ref = useRef<HTMLDialogElement>(null);
  const signup = prompt === "register";
  useEffect(() => {
    if (prompt) ref.current?.showModal();
    else ref.current?.close();
  }, [prompt]);
  function close() {
    ask(null);
    remember(undefined);
    report("");
  }
  if (!prompt)
    return problem ? (
      <div className="accountAlert" role="alert">
        {problem}
        <button onClick={() => location.reload()}>Обновить</button>
      </div>
    ) : null;
  return (
    <dialog
      ref={ref}
      className="authDialog"
      onCancel={close}
      aria-labelledby="authTitle"
    >
      <button
        className="close"
        disabled={busy}
        onClick={close}
        aria-label="Закрыть"
      >
        <X />
      </button>
      <i>
        <GraduationCap />
      </i>
      <h2 id="authTitle">{signup ? "Создать аккаунт" : "Войти в «Шанс»"}</h2>
      <p>
        {pending
          ? "После входа учреждение добавится в избранное."
          : "Сохраняйте вузы и следите за ответами в личном кабинете."}
      </p>
      <form
        key={prompt}
        className="fields"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!(await send(prompt, new FormData(e.currentTarget)))) return;
          ask(null);
          remember(undefined);
          if (pending)
            await send("favorite", {
              institution: String(pending),
              value: "yes",
            });
          else if (page <= 0) cabinet();
        }}
      >
        {signup && (
          <>
            <label>
              Имя
              <input
                name="first_name"
                autoComplete="given-name"
                maxLength={100}
                required
              />
            </label>
            <label>
              Электронная почта
              <input type="email" name="email" autoComplete="email" required />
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
          />
        </label>
        <label>
          Пароль
          <input
            type="password"
            autoComplete={signup ? "new-password" : "current-password"}
            name={signup ? "password1" : "password"}
            required
          />
        </label>
        {signup && (
          <>
            <small>
              От 8 символов. Используйте буквы и цифры, избегайте
              распространённых паролей.
            </small>
            <label>
              Повторите пароль
              <input
                type="password"
                name="password2"
                autoComplete="new-password"
                required
              />
            </label>
          </>
        )}
        {problem && <p role="alert">{problem}</p>}
        <button disabled={busy || !ready} className="primary">
          {signup ? "Зарегистрироваться" : "Войти"}
        </button>
      </form>
      <button
        className="switchAuth"
        disabled={busy}
        onClick={() => {
          report("");
          ask(signup ? "login" : "register");
        }}
      >
        {signup ? "Уже есть аккаунт? Войти" : "Создать аккаунт"}
      </button>
    </dialog>
  );
}
