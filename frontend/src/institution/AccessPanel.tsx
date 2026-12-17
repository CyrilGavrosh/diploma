import { Check, CircleHelp, Minus, ExternalLink } from "lucide-react";
import type { Building } from "../catalog/types";
import { date, type SiteDetails } from "./types";
const questions: Record<string, string> = {
  "Доступный вход": "Какой вход без ступеней открыт в день посещения?",
  Пандус: "Есть ли у входа пандус с поручнями и какой у него уклон?",
  Лифт: "Можно ли на лифте добраться до нужного этажа? Какова ширина дверей?",
  "Доступный санузел":
    "На каком этаже есть санузел с поручнями и местом для разворота?",
  "Доступ в аудитории":
    "Есть ли путь без ступеней от входа до нужной аудитории?",
  "Тактильная навигация":
    "Есть ли тактильные указатели и таблички со шрифтом Брайля?",
  "Оборудование для слабослышащих":
    "В каких аудиториях есть индукционная петля или системы усиления звука?",
  "Адаптированные материалы":
    "Можно ли получить материалы в формате для экранного диктора или крупным шрифтом?",
  "Индивидуальное сопровождение":
    "Можно ли заранее договориться о встрече у входа и сопровождении?",
};
export default function AccessPanel({
  building,
  info,
  features,
}: {
  building: Building;
  info: SiteDetails["buildings"][number];
  features: string[];
}) {
  const sorted = [...features].sort(
    (a, b) =>
      Number(building.conditions[a] == null) -
      Number(building.conditions[b] == null),
  );
  return (
    <section className="accessPanel" id="access">
      <h2>Доступность корпуса</h2>
      <p aria-live="polite">
        {info.label} · {building.address}
      </p>
      <div className="accessGrid">
        {sorted.map((f) => {
          const value = building.conditions[f],
            item = info.evidence[f];
          return (
            <div key={f}>
              <h3>{f}</h3>
              <span className={value ? "positive" : "uncertain"}>
                {value ? (
                  <Check />
                ) : value === false ? (
                  <Minus />
                ) : (
                  <CircleHelp />
                )}
                {value ? "Есть" : value === false ? "Нет" : "Нет данных"}
              </span>
              <p>
                {item?.notes ||
                  questions[f] ||
                  "Уточните условия у представителя учреждения."}
              </p>
              {item?.source.startsWith("https://") && (
                <a href={item.source} target="_blank" rel="noreferrer">
                  Источник{item.checked ? " · " + date(item.checked) : ""}{" "}
                  <ExternalLink />
                </a>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
