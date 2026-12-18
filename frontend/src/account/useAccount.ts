import { useEffect, useRef, useState } from "react";
export type Applicant = {
  administrator: boolean;
  moderator: boolean;
  schools: {
    institution_id: number;
    institution__name: string;
    institution__short_name: string;
  }[];
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  email: string;
  verified: boolean;
  contrast: boolean;
  favorites: number[];
  needs: string[];
  comments: {
    id: number;
    institution__name: string;
    status: string;
    text: string;
    created_at: string;
  }[];
  inquiries: {
    id: number;
    name: string;
    subject: string;
    status: string;
    created_at: string;
    messages: { mine: boolean; text: string; date: string }[];
  }[];
};
type Session = { localMail: boolean; csrf: string; user: Applicant | null };
export function useAccount(
  ask: (mode: "login" | "register", pending?: number) => void,
) {
  const [session, set] = useState<Session>(),
    [busy, wait] = useState(false),
    [problem, report] = useState("");
  const token = useRef(""),
    lock = useRef(false);
  async function send(
    action: string,
    fields: FormData | Record<string, string> = {},
  ) {
    if (lock.current) return false;
    lock.current = true;
    wait(true);
    report("");
    try {
      const body =
        fields instanceof FormData ? fields : new URLSearchParams(fields);
      body.set("action", action);
      const response = await fetch(
        "/api/account/",
        action
          ? { method: "POST", headers: { "X-CSRFToken": token.current }, body }
          : { cache: "no-store" },
      );
      const result = await response.json();
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) set(undefined);
        report(result.error || "Повторите попытку.");
        return false;
      }
      token.current = result.csrf;
      set(result);
      return true;
    } catch {
      report("Ошибка соединения. Обновите страницу.");
      return false;
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  useEffect(() => {
    void send("");
    const refresh = () => {
      if (!document.hidden) void send("");
    };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, []);
  const user = session?.user;
  const favs = user?.favorites ?? [];
  function favorite(id: number) {
    if (!user) {
      ask("login", id);
      return;
    }
    void send("favorite", {
      institution: String(id),
      value: favs.includes(id) ? "no" : "yes",
    });
  }
  return {
    user,
    send,
    favs,
    favorite,
    ask,
    busy,
    problem,
    report,
    localMail: session?.localMail,
    ready: !!session,
  };
}
