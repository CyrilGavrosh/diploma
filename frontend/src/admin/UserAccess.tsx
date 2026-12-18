import {
  Ban,
  LockOpen,
  Mail,
  MailX,
  KeyRound,
  LogOut,
  type LucideIcon,
} from "lucide-react";
export type Access = {
  role: string;
  status: string;
  verified: boolean;
  lastLogin: string | null;
  actions: string[];
};
export const commands: Record<
  string,
  { title: string; confirm: string; Icon: LucideIcon }
> = {
  block: {
    title: "Заблокировать",
    confirm:
      "Закрыть доступ, завершить все сеансы и отменить действующие ссылки?",
    Icon: Ban,
  },
  unblock: {
    title: "Разблокировать",
    confirm: "Снова разрешить вход с прежней ролью?",
    Icon: LockOpen,
  },
  logout_all: {
    title: "Завершить все сеансы",
    confirm: "Выйти из аккаунта на всех устройствах?",
    Icon: LogOut,
  },
  reset: {
    title: "Отправить ссылку для смены пароля",
    confirm:
      "Отправить ссылку на подтверждённую почту? Ссылка действует 30 минут.",
    Icon: KeyRound,
  },
  reinvite: {
    title: "Отправить приглашение повторно",
    confirm:
      "Отправить новое приглашение? Предыдущая ссылка перестанет действовать.",
    Icon: Mail,
  },
  revoke: {
    title: "Отозвать приглашение",
    confirm:
      "Отозвать приглашение и закрыть возможность активации по этой ссылке?",
    Icon: MailX,
  },
};
export default function UserAccess({
  access,
  busy,
  run,
}: {
  access: Access;
  busy: boolean;
  run: (action: string) => void;
}) {
  return (
    <section className="accessCard" aria-label="Управление доступом">
      <div>
        <strong>{access.role}</strong>
        <span data-access={access.status}>{access.status}</span>
      </div>
      <small>
        {access.verified ? "Почта подтверждена" : "Почта не подтверждена"} ·{" "}
        {access.lastLogin
          ? "Последний вход " +
            new Date(access.lastLogin).toLocaleString("ru-RU")
          : "Входов пока не было"}
      </small>
      {!!access.actions.length && (
        <div>
          {access.actions.map((key) => {
            const { Icon, title } = commands[key];
            return (
              <button
                key={key}
                type="button"
                className={["block", "revoke"].includes(key) ? "remove" : ""}
                disabled={busy}
                onClick={() => run(key)}
              >
                <Icon />
                {title}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
