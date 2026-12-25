import type { Display } from "../ui/display";
import { useEffect, useRef, useState } from "react";
export type Applicant = {
  role: "applicant" | "representative" | "admin" | "moderator";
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
  display: Display;
  favorites: number[];
  needs: string[];
  comments: {
    replies: {
      id: number;
      signature: string;
      text: string;
      created_at: string;
    }[];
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
  const loginRole = useRef<Applicant["role"] | undefined>(undefined);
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
      if (!action || !token.current) {
        const response = await fetch("/api/account/", {
          cache: "no-store",
          signal: AbortSignal.timeout(10000),
        });
        if (!response.ok) throw new Error("Session unavailable");
        const current: Session = await response.json();
        if (!current.csrf) throw new Error("Missing session token");
        token.current = current.csrf;
        set(current);
        if (!action) return true;
        if (current.user && (action === "login" || action === "register"))
          return false;
      }
      const response = await fetch("/api/account/", {
        method: "POST",
        headers: { "X-CSRFToken": token.current },
        body,
        signal: AbortSignal.timeout(30000),
      });
      const result = await response.json();
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          token.current = "";
          set(undefined);
        }
        report(result.error || "Повторите попытку.");
        return false;
      }
      if (action === "login") loginRole.current = result.user?.role;
      token.current = result.csrf;
      set(result);
      return true;
    } catch {
      report(
        "Нет ответа от сервера. Проверьте соединение и повторите попытку.",
      );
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
    loginRole,
    canApply: !user || user.role === "applicant",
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
