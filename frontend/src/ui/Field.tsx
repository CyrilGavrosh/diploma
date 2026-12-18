import { useId, useState, type InputHTMLAttributes } from "react";
import {
  AtSign,
  Mail,
  UserRound,
  MessageSquare,
  AlertCircle,
} from "lucide-react";

type Props = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  name: string;
};
export function Field({ label, name, ...props }: Props) {
  const id = useId();
  const [error, setError] = useState("");
  const Icon =
    props.type === "email"
      ? Mail
      : name === "username"
        ? AtSign
        : name === "subject"
          ? MessageSquare
          : UserRound;
  function validate(input: HTMLInputElement) {
    const message = input.validity.valueMissing
      ? "Заполните поле «" + label + "»"
      : input.validity.typeMismatch
        ? "Введите адрес в формате name@example.com"
        : input.validationMessage;
    setError(message);
  }
  return (
    <div className={"control field-" + name}>
      <label htmlFor={id}>{label}</label>
      <div className="inputShell">
        <Icon aria-hidden />
        <input
          {...props}
          id={id}
          name={name}
          aria-invalid={!!error}
          aria-describedby={error ? id + "-error" : undefined}
          onInvalid={(e) => validate(e.currentTarget)}
          onBlur={(e) => validate(e.currentTarget)}
          onInput={(e) => {
            if (error) validate(e.currentTarget);
          }}
        />
      </div>
      {error && (
        <small className="fieldError" role="alert" id={id + "-error"}>
          <AlertCircle />
          {error}
        </small>
      )}
    </div>
  );
}
