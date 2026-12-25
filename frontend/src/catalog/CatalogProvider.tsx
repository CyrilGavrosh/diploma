import { focusTarget } from "../ui/focus";
import { useRef } from "react";
import { useAccount } from "../account/useAccount";
import {
  useEffect,
  useMemo,
  useState,
  createContext,
  useContext,
  type ReactNode,
} from "react";
import type { Building, Catalog } from "./types";
const toggle = <T,>(list: T[], x: T) =>
  list.includes(x) ? list.filter((y) => y !== x) : [...list, x];
function useCatalogState() {
  const [data, set] = useState<Catalog>(),
    [error, fail] = useState(false);
  const [kind, setKind] = useState("");
  const [compare, setCompare] = useState<number[]>([]);
  const [q, query] = useState(""),
    [city, choose] = useState(""),
    [spec, study] = useState(""),
    [features, filter] = useState<string[]>([]);
  const [map, showMap] = useState(false),
    [extra, expand] = useState(false),
    [saved, only] = useState(false),
    [menu, nav] = useState(false);
  function ask(mode: "login" | "register", pending?: number) {
    const state = page <= -2 ? history.state : { pending, from: page };
    account.report("");
    if (!account.ready && !account.busy) void account.send("");
    nav(false);
    history.pushState(state, "", "/" + mode);
    setPage(mode === "login" ? -2 : -3);
    window.scrollTo(0, 0);
  }
  const account = useAccount(ask);
  const { favs } = account;
  const cabinet = () => {
    nav(false);
    if (page <= -2) history.replaceState({}, "", "/account");
    else history.pushState({}, "", "/account");
    setPage(-1);
    window.scrollTo(0, 0);
  };
  const [selected, setDialog] = useState(0);
  const route = () =>
    [
      "/invite-email",
      "/forgot-password",
      "/resend",
      "/reset-email",
      "/verify-email",
    ].includes(location.pathname)
      ? -4
      : location.pathname === "/login"
        ? -2
        : location.pathname === "/register"
          ? -3
          : location.pathname === "/account"
            ? -1
            : Number(
                location.pathname.match(/^\/institutions\/(\d+)\/?$/)?.[1] || 0,
              );
  const [page, setPage] = useState(route);
  const previous = useRef(page);
  useEffect(() => {
    const changed = previous.current !== page;
    previous.current = page;
    const initial = document.activeElement;
    const update = () => {
      const heading = document.querySelector<HTMLElement>("main h1");
      if (!heading) return;
      document.title = heading.innerText.replace(/\s+/g, " ") + " — Шанс";
      if (
        changed &&
        !location.hash &&
        (document.activeElement === initial ||
          document.activeElement === document.body)
      )
        focusTarget(heading);
      observer.disconnect();
    };
    const observer = new MutationObserver(update);
    observer.observe(document.body, { childList: true, subtree: true });
    update();
    return () => observer.disconnect();
  }, [page]);
  useEffect(() => {
    const back = () => {
      account.report("");
      setPage(route());
      setDialog(0);
      nav(false);
    };
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);
  const open = (id: number) => {
    if (id <= 0) {
      setDialog(id);
      return;
    }
    if (page <= -2) history.replaceState({}, "", "/institutions/" + id);
    else history.pushState({}, "", "/institutions/" + id);
    setPage(id);
    window.scrollTo(0, 0);
  };
  const [revision, updateCatalog] = useState(0);
  useEffect(() => {
    fetch("/api/catalog/")
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then(set)
      .catch(() => fail(true));
  }, [revision]);
  const rows = useMemo(
    () =>
      data?.items.filter(
        (b) =>
          (!saved || favs.includes(b.institution)) &&
          (!kind || kind === b.kind) &&
          (!city || city === b.city) &&
          (!spec || b.specialties.includes(spec)) &&
          features.every((x) => b.conditions[x] === true) &&
          [
            b.kind,
            b.fullName,
            b.name,
            b.city,
            b.address,
            ...b.specialties,
            ...Object.values(data.profiles?.[b.institution] || {}).flat(),
          ]
            .join(" ")
            .toLowerCase()
            .includes(q.trim().toLowerCase()),
      ) || [],
    [data, kind, saved, favs, q, city, spec, features],
  );
  const groups = useMemo(() => {
    const grouped = new Map<number, Building[]>();
    for (const b of rows) {
      if (!grouped.has(b.institution)) grouped.set(b.institution, []);
      grouped.get(b.institution)!.push(b);
    }
    return [...grouped.values()].sort(
      (a, b) => Number(!!b[0].website) - Number(!!a[0].website),
    );
  }, [rows]);
  const reset = () => {
    setKind("");
    query("");
    choose("");
    study("");
    filter([]);
  };
  const go = (id: string) => {
    if (page) {
      history.pushState({}, "", "/");
      setPage(0);
    }
    nav(false);
    requestAnimationFrame(() =>
      focusTarget(
        document.querySelector(id === "results" ? "#results h2" : "main h1"),
      ),
    );
  };
  const demo = data?.items.some(
    (b) =>
      (b.name === "Альфа" && b.address === "ул. Учебная, 1") ||
      (b.name === "Гамма" && b.id === 4) ||
      (b.name === "Бета" && b.id === 3),
  );

  return {
    kind,
    setKind,
    compare,
    setCompare,
    data,
    error,
    q,
    query,
    city,
    choose,
    spec,
    study,
    features,
    filter,
    map,
    showMap,
    extra,
    expand,
    saved,
    only,
    menu,
    nav,
    ...account,
    refreshCatalog: () => updateCatalog((n) => n + 1),
    cabinet,
    page,
    selected,
    open,
    rows,
    groups,
    reset,
    go,
    demo,
    toggle,
  };
}
const Context = createContext<ReturnType<typeof useCatalogState> | null>(null);
export function CatalogProvider({ children }: { children: ReactNode }) {
  const value = useCatalogState();
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useCatalog() {
  const state = useContext(Context);
  if (!state) throw Error("Missing CatalogProvider");
  return state;
}
