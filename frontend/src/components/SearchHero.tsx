import { focusTarget } from "../ui/focus";
import { Search, MapPin, ChevronDown, SlidersHorizontal } from "lucide-react";
import { useCatalog } from "../catalog/CatalogProvider";
export default function SearchHero() {
  const {
    mode,
    setMode,
    kind,
    setKind,
    available,
    groups,
    user,
    go,
    q,
    query,
    city,
    choose,
    data,
    extra,
    expand,
    features,
    spec,
    study,
    filter,
    toggle,
    reset,
  } = useCatalog();

  const choices = available.filter(
    (b) => (!city || b.city === city) && (!kind || b.kind === kind),
  );
  const specialties = Array.from(
    new Set([...choices.flatMap((b) => b.specialties), spec].filter(Boolean)),
  ).sort((a, b) => a.localeCompare(b, "ru"));
  const modes = Array.from(
    new Set(
      [
        ...choices.flatMap(
          (b) =>
            data?.courses?.[b.institution]
              ?.filter((a) => !spec || a.name === spec)
              .map((a) => a.mode) || [],
        ),
        mode,
      ].filter(Boolean),
    ),
  );
  return (
    <>
      <section className="hero">
        <div className="art" aria-hidden="true" />
        <div className="intro">
          <h1>
            Образование
            <br />
            без <em>барьеров</em>
          </h1>
          <p>
            Выберите, где учиться в Беларуси. Сравните специальности и
            доступность учебных корпусов.
          </p>
        </div>
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            expand(false);
            go("results");
          }}
        >
          <label>
            <Search />
            <input
              aria-label="Поиск по названию или специальности"
              type="search"
              placeholder="Вуз или специальность"
              value={q}
              onChange={(e) => query(e.target.value)}
            />
          </label>
          <label>
            <MapPin />
            <select
              aria-label="Город"
              value={city}
              onChange={(e) => choose(e.target.value)}
            >
              <option value="">Все города</option>
              {Array.from(
                new Set(
                  [...available.map((b) => b.city), city].filter(Boolean),
                ),
              ).map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <ChevronDown />
          </label>
          <button
            type="button"
            aria-expanded={extra}
            aria-controls={extra ? "extra-filters" : undefined}
            onClick={() => {
              expand(!extra);
              if (!extra)
                requestAnimationFrame(() =>
                  focusTarget(document.querySelector("#extra-filters h2")),
                );
            }}
          >
            <SlidersHorizontal />
            Фильтры{" "}
            {features.length + [spec, mode, kind].filter(Boolean).length || ""}
          </button>
          <button className="primary">Найти</button>
        </form>
      </section>
      {extra && (
        <div
          className="filters"
          id="extra-filters"
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              expand(false);
              document
                .querySelector<HTMLButtonElement>(".hero [aria-expanded]")
                ?.focus();
            }
          }}
        >
          <div className="filterHeader">
            <h2>Фильтры</h2>
            <button onClick={reset}>Сбросить</button>
            <button
              onClick={() => {
                expand(false);
                document
                  .querySelector<HTMLButtonElement>(".hero [aria-expanded]")
                  ?.focus();
              }}
            >
              Закрыть
            </button>
          </div>
          <div className="filterGrid">
            <label>
              Тип учреждения
              <select value={kind} onChange={(e) => setKind(e.target.value)}>
                <option value="">Все типы</option>
                {Array.from(new Set(available.map((b) => b.kind))).map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            <label>
              Специальность{" "}
              <select value={spec} onChange={(e) => study(e.target.value)}>
                <option value="">Все</option>
                {specialties.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label>
              Форма обучения
              <select value={mode} onChange={(e) => setMode(e.target.value)}>
                <option value="">Все формы</option>
                {modes.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
          </div>
          {user?.needs.length ? (
            <button className="myNeeds" onClick={() => filter(user.needs)}>
              Применить условия из профиля
            </button>
          ) : null}
          <fieldset>
            <legend>Доступность корпуса</legend>
            <p>
              Все выбранные условия должны быть отмечены в одном здании. Место
              занятий уточните в вузе.
            </p>
            <div className="choices">
              {data?.features.map((x) => (
                <label key={x}>
                  <input
                    type="checkbox"
                    checked={features.includes(x)}
                    onChange={() => filter(toggle(features, x))}
                  />
                  {x}
                </label>
              ))}
            </div>
          </fieldset>
          <button
            className="primary"
            onClick={() => {
              expand(false);
              go("results");
            }}
          >
            Показать результаты · {groups.length}
          </button>
        </div>
      )}
    </>
  );
}
