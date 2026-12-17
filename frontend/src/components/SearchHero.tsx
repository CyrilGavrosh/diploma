import { Search, MapPin, ChevronDown, SlidersHorizontal } from "lucide-react";
import { useCatalog } from "../catalog/CatalogProvider";
export default function SearchHero() {
  const {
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

  return (
    <>
      <section className="hero">
        <div className="art" />
        <div className="intro">
          <h1>
            Образование
            <br />
            без <em>барьеров</em>
          </h1>
          <p>
            Найдите вуз или колледж Беларуси с подходящими условиями обучения и
            доступной средой.
          </p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            go("results");
          }}
        >
          <label>
            <Search />
            <input
              aria-label="Поиск"
              placeholder="Название или специальность"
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
              {data?.cities.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <ChevronDown />
          </label>
          <button
            type="button"
            aria-expanded={extra}
            onClick={() => expand(!extra)}
          >
            <SlidersHorizontal />
            Фильтры {features.length + Number(!!spec) || ""}
          </button>
          <button className="primary">Найти</button>
        </form>
      </section>
      {extra && (
        <div className="filters">
          <label>
            Специальность{" "}
            <select value={spec} onChange={(e) => study(e.target.value)}>
              <option value="">Все</option>
              {data?.specialties.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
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
          <button onClick={reset}>Сбросить</button>
        </div>
      )}
    </>
  );
}
