import { focusTarget } from "../ui/focus";
import {
  Accessibility,
  ArrowUpDown,
  Landmark,
  School,
  LayoutGrid,
  X,
} from "lucide-react";
import { useCatalog } from "../catalog/CatalogProvider";
export default function QuickFilters() {
  const {
    data,
    kind,
    setKind,
    features,
    filter,
    toggle,
    q,
    city,
    spec,
    reset,
  } = useCatalog();
  const kinds = [...new Set(data?.items.map((b) => b.kind))];
  return (
    <div className="quick" role="group" aria-label="Быстрые фильтры">
      <button
        aria-pressed={!kind && !features.length && !q && !city && !spec}
        onClick={() => {
          reset();
          focusTarget(document.querySelector("#results h2"));
        }}
      >
        <LayoutGrid />
        Все
      </button>
      {kinds.map((k) => (
        <button
          key={k}
          aria-pressed={kind === k}
          onClick={() => setKind(kind === k ? "" : k)}
        >
          {k === "Колледж" ? <School /> : <Landmark />}
          {k === "Университет"
            ? "Университеты"
            : k === "Колледж"
              ? "Колледжи"
              : k}
        </button>
      ))}
      {data?.features.slice(0, 2).map((f) => (
        <button
          key={f}
          aria-pressed={features.includes(f)}
          onClick={() => filter(toggle(features, f))}
        >
          {f === "Лифт" ? <ArrowUpDown /> : <Accessibility />}
          {f}
        </button>
      ))}
      {(kind || features.length || q || city || spec) && (
        <button
          onClick={() => {
            reset();
            focusTarget(document.querySelector("#results h2"));
          }}
        >
          <X />
          Сбросить
        </button>
      )}
    </div>
  );
}
