import { useState } from "react";
import {
  ShieldCheck,
  LayoutDashboard,
  Users,
  Building2,
  GraduationCap,
  MessagesSquare,
  BookOpen,
  ScrollText,
  History,
  LogOut,
  FileSpreadsheet,
  RefreshCw,
  ArrowUpRight,
} from "lucide-react";
import { useCatalog } from "../catalog/CatalogProvider";
import { ReviewQueue } from "../account/Moderation";
import { useResource } from "../ui/useResource";
import Records from "./Records";
import Exchange from "./Exchange";
import "./admin.css";

const sections = [
  ["Обзор", LayoutDashboard, ["stats"]],
  ["Пользователи", Users, ["users"]],
  [
    "Учреждения",
    Building2,
    ["schools", "contacts", "campuses", "access", "photos"],
  ],
  [
    "Специальности",
    GraduationCap,
    ["specialties", "programs", "admissions", "fields", "modes"],
  ],
  ["Модерация", ShieldCheck, ["review"]],
  ["Обратная связь", MessagesSquare, ["comments", "inquiries", "complaints"]],
  ["Документы", ScrollText, ["documents"]],
  ["Справочники", BookOpen, ["types", "cities", "regions", "features"]],
  ["Импорт и экспорт", FileSpreadsheet, ["excel"]],
  ["Журнал действий", History, ["log"]],
] as const;
const labels: Record<string, string> = {
  schools: "Учреждения",
  contacts: "Контакты",
  campuses: "Корпуса",
  access: "Доступность",
  photos: "Фотографии",
  specialties: "Специальности",
  programs: "Программы вузов",
  admissions: "Приём",
  fields: "Направления",
  modes: "Формы обучения",
  types: "Типы учреждений",
  cities: "Города",
  regions: "Регионы",
  features: "Условия доступности",
  comments: "Отзывы",
  inquiries: "Обращения",
  complaints: "Жалобы",
};
export default function Administration() {
  const { send, go } = useCatalog();
  const [key, set] = useState("stats"),
    [version, refresh] = useState(0);
  const [heading, , tabs] = sections.find(([, , items]) =>
    items.some((v) => v === key),
  )!;
  function open(next: string) {
    set(next);
    refresh((v) => v + 1);
  }
  return (
    <main className="wrap cabinet office adminPage">
      <div className="welcome">
        <div>
          <small>
            <ShieldCheck /> Кабинет администратора
          </small>
          <h1>Управление сайтом</h1>
        </div>
      </div>
      <div className="dashboard">
        <aside>
          {sections.map(([name, Icon, items]) => (
            <button
              key={name}
              onClick={() => open(items[0])}
              aria-pressed={name === heading}
            >
              <Icon />
              {name}
            </button>
          ))}
          <button
            onClick={async () => {
              if (await send("logout")) go("top");
            }}
          >
            <LogOut />
            Выйти
          </button>
        </aside>
        <section className="panel">
          {key !== "review" && (
            <div className="officeTitle">
              <h2 aria-live="polite" aria-atomic="true">
                {heading}
              </h2>
              <button
                aria-label="Обновить раздел"
                onClick={() => refresh((v) => v + 1)}
              >
                <RefreshCw />
              </button>
            </div>
          )}
          {tabs.length > 1 && (
            <div className="adminTabs">
              {tabs.map((t) => (
                <button
                  key={t}
                  aria-pressed={key === t}
                  onClick={() => open(t)}
                >
                  {labels[t]}
                </button>
              ))}
            </div>
          )}
          {key === "review" ? (
            <ReviewQueue embedded />
          ) : key === "stats" ? (
            <Overview version={version} open={open} />
          ) : key === "excel" ? (
            <Exchange />
          ) : (
            <Records key={key} resource={key} version={version} />
          )}
        </section>
      </div>
    </main>
  );
}

type Stats = {
  schools: number;
  published: number;
  users: number;
  specialties: number;
  inquiries: number;
  pending: number;
  updated: string;
  lastAction: string;
  types: { name: string; total: number }[];
  days: string[];
  registrations: number[];
  questions: number[];
  decisions: number[];
};
function Overview({
  version,
  open,
}: {
  version: number;
  open: (key: string) => void;
}) {
  const { data: s, error } = useResource<Stats>("/api/manage/stats/", version);
  if (!s) return <p role="status">{error || "Загружаем статистику…"}</p>;
  const metrics = [
    ["Учреждения", s.schools, "schools", Building2],
    ["Пользователи", s.users, "users", Users],
    ["Специальности", s.specialties, "specialties", GraduationCap],
    ["Обращения", s.inquiries, "inquiries", MessagesSquare],
    ["На модерации", s.pending, "review", ShieldCheck],
    ["Опубликовано вузов и колледжей", s.published, "schools", BookOpen],
  ] as const;
  const series = [
    ["Регистрации", s.registrations],
    ["Обращения", s.questions],
    ["Решения", s.decisions],
  ] as const;
  const max = Math.max(1, ...series.flatMap((x) => x[1]));
  return (
    <>
      <div className="adminMetrics">
        {metrics.map(([label, count, target, Icon]) => (
          <button key={label} onClick={() => open(target)}>
            <Icon />
            <ArrowUpRight />
            <strong>{count}</strong>
            {label}
          </button>
        ))}
      </div>
      <div className="adminCharts">
        <div>
          <h3>Активность за 7 дней</h3>
          <div className="adminLegend">
            {series.map(([name, values]) => (
              <span key={name}>
                {name} · {values.reduce((a, b) => a + b, 0)}
              </span>
            ))}
          </div>
          <div className="adminPlot">
            {s.days.map((d, i) => (
              <div key={d}>
                <div>
                  {series.map(([name, values]) => (
                    <span
                      key={name}
                      role="img"
                      aria-label={name + " " + d + " · " + values[i]}
                      title={name + " · " + values[i]}
                      style={{ height: (values[i] / max) * 100 + "%" }}
                    />
                  ))}
                </div>
                {d.slice(8)}.{d.slice(5, 7)}
              </div>
            ))}
          </div>
        </div>
        <div>
          <h3>Типы учреждений</h3>
          {s.types.map((t) => (
            <div key={t.name} className="typeBar">
              {t.name} <strong>{t.total}</strong>
              <progress max={s.schools || 1} value={t.total} />
            </div>
          ))}
        </div>
      </div>
      <p>
        Карточки учреждений обновлены{" "}
        {s.updated ? new Date(s.updated).toLocaleString("ru-RU") : "—"}
        <br />
        Последнее действие администратора ·{" "}
        {s.lastAction ? new Date(s.lastAction).toLocaleString("ru-RU") : "—"}
      </p>
    </>
  );
}
