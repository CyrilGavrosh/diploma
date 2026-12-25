import {
  Accessibility,
  ArrowUpDown,
  DoorOpen,
  X,
  ArrowDownAZ,
  SlidersHorizontal,
} from "lucide-react";
import { useCatalog } from "../catalog/CatalogProvider";
import { focusTarget } from "../ui/focus";
export default function QuickFilters() {
  const {
    data,
    kind,
    setKind,
    features,
    filter,
    toggle,
    q,
    query,
    city,
    choose,
    spec,
    study,
    mode,
    setMode,
    sort,
    setSort,
    reset,
    expand,
  } = useCatalog();
  const options = ["Доступный вход", "Пандус", "Лифт"].filter((f) =>
    data?.features.includes(f),
  );
  const active: [string, () => void][] = [
    [q, () => query("")],
    [city, () => choose("")],
    [kind, () => setKind("")],
    [spec, () => study("")],
    [mode, () => setMode("")],
  ];
  for (const f of features)
    if (!options.includes(f))
      active.push([f, () => filter(toggle(features, f))]);
  function remove(clear: () => void) {
    clear();
    focusTarget(document.querySelector("#results h2"));
  }
  return (
    <div className="quick" role="group" aria-label="Быстрые фильтры">
      <button
        className="adjust"
        onClick={() => {
          expand(true);
          requestAnimationFrame(() =>
            focusTarget(document.querySelector("#extra-filters h2")),
          );
        }}
      >
        <SlidersHorizontal />
        Все фильтры
      </button>
      {options.map((f) => (
        <button
          key={f}
          aria-pressed={features.includes(f)}
          onClick={() => filter(toggle(features, f))}
        >
          {f === "Лифт" ? (
            <ArrowUpDown />
          ) : f === "Пандус" ? (
            <Accessibility />
          ) : (
            <DoorOpen />
          )}
          {f}
        </button>
      ))}
      {active.map(
        ([label, clear], i) =>
          label && (
            <button
              className="chip"
              key={i}
              aria-label={"Убрать фильтр " + label}
              onClick={() => remove(clear)}
            >
              {label}
              <X />
            </button>
          ),
      )}
      {(features.length > 0 || active.some(([label]) => label)) && (
        <button className="resetAll" onClick={() => remove(reset)}>
          Сбросить
        </button>
      )}
      <label className="sort">
        <ArrowDownAZ />
        <select
          aria-label="Сортировка"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          <option value="best">По соответствию</option>
          <option value="alpha">По названию</option>
          <option value="programs">По числу программ</option>
        </select>
      </label>
    </div>
  );
}
