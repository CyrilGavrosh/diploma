import { useId, useState } from "react";
import {
  LockKeyhole,
  Eye,
  EyeOff,
  CheckCircle2,
  Circle,
  XCircle,
} from "lucide-react";

const rules = [
  ["Не менее 15 символов", (s: string) => Array.from(s).length >= 15],
  ["Заглавная буква", (s: string) => /\p{Lu}/u.test(s)],
  ["Строчная буква", (s: string) => /\p{Ll}/u.test(s)],
  ["Цифра", (s: string) => /\p{Nd}/u.test(s)],
] as const;

export function PasswordInput({
  name,
  label,
  current = false,
  optional = false,
  onValue,
  valid,
  description,
}: {
  name: string;
  label: string;
  current?: boolean;
  optional?: boolean;
  onValue?: (s: string) => void;
  valid?: boolean;
  description?: string;
}) {
  const [show, reveal] = useState(false);
  const id = useId();
  return (
    <div className="secret">
      <label htmlFor={id}>{label}</label>
      <div className="secretBox inputShell" data-valid={valid}>
        <LockKeyhole aria-hidden />
        <input
          placeholder={
            current
              ? "Введите пароль"
              : name.endsWith("2")
                ? "Ещё раз"
                : "Минимум 15 символов"
          }
          id={id}
          type={show ? "text" : "password"}
          required={!optional}
          name={name}
          aria-invalid={valid === false}
          aria-describedby={description}
          autoComplete={current ? "current-password" : "new-password"}
          onChange={(e) => onValue?.(e.target.value)}
        />
        <button
          type="button"
          aria-label={(show ? "Скрыть" : "Показать") + " пароль · " + label}
          aria-controls={id}
          onClick={() => reveal(!show)}
        >
          {show ? <EyeOff /> : <Eye />}
        </button>
      </div>
    </div>
  );
}

export function NewPassword({
  change = false,
  invite = false,
  disabled,
}: {
  change?: boolean;
  invite?: boolean;
  disabled: boolean;
}) {
  const [password, update] = useState(""),
    [repeat, confirm] = useState("");
  const id = useId();
  const prefix = change ? "new_password" : "password";
  const valid = rules.every(([, test]) => test(password));
  const match = password === repeat;
  return (
    <>
      <PasswordInput
        name={prefix + "1"}
        label={change ? "Новый пароль" : "Пароль"}
        valid={password ? valid : undefined}
        onValue={update}
        description={id}
      />
      <ul id={id} className="passwordRules" aria-live="polite">
        {rules.map(([label, test]) => {
          const ok = test(password);
          const Icon = !password ? Circle : ok ? CheckCircle2 : XCircle;
          return (
            <li key={label} data-valid={password ? ok : undefined}>
              <Icon aria-hidden />
              <span className="srText">
                {password ? (ok ? "Выполнено: " : "Не выполнено: ") : ""}
              </span>
              {label}
            </li>
          );
        })}
      </ul>
      <PasswordInput
        name={prefix + "2"}
        label="Повторите пароль"
        valid={repeat ? match : undefined}
        onValue={confirm}
        description={id + "-match"}
      />
      <span
        id={id + "-match"}
        role="status"
        className="match"
        data-valid={match}
      >
        {repeat ? (match ? "Пароли совпадают" : "Пароли не совпадают") : ""}
      </span>
      <button className="primary" disabled={disabled || !valid || !match}>
        {invite
          ? "Активировать аккаунт"
          : change
            ? "Изменить пароль"
            : "Зарегистрироваться"}
      </button>
    </>
  );
}
