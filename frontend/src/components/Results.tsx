import QuickFilters from "./QuickFilters";
import CampusMap from "../catalog/CampusMap";
import InstitutionCard from "./InstitutionCard";
import { Map as MapIcon, List } from "lucide-react";
import { useCatalog } from "../catalog/CatalogProvider";
export default function Results() {
  const {
    go,
    mixed,
    includeDemo,
    setIncludeDemo,
    alternatives,
    features,
    filter,
    saved,
    groups,
    map,
    showMap,

    reset,
    error,
    data,
    rows,
    favs,
    only,
    open,
    demo,
  } = useCatalog();

  return (
    <>
      <section id="results">
        <div className="heading">
          <h2>
            {saved ? "Избранное" : "Каталог учреждений"}{" "}
            <small role="status" aria-atomic="true">
              <span className="srText">Найдено учреждений: </span>
              {groups.length}
            </small>
          </h2>
          <div className="tabs">
            <button aria-pressed={!map} onClick={() => showMap(false)}>
              <List />
              Список
            </button>
            <button aria-pressed={map} onClick={() => showMap(true)}>
              <MapIcon />
              Карта
            </button>
          </div>
        </div>
        <QuickFilters />
        {error ? (
          <p role="alert">
            Каталог недоступен. <a href="/">Повторить</a>
          </p>
        ) : !data ? (
          <p>Загружаем каталог…</p>
        ) : !rows.length ? (
          <div className="empty" role="status">
            <h3>
              {saved && !favs.length
                ? "Нажмите на сердце, чтобы сохранить учреждение"
                : "Совпадений нет"}
            </h3>
            {(!saved || !!favs.length) && (
              <p>
                {features.length
                  ? "Нет корпуса с подтверждением всех выбранных условий. Возможно, сведения ещё не заполнены."
                  : "Попробуйте изменить запрос или убрать один из фильтров."}
              </p>
            )}
            {alternatives.map((a) => (
              <button
                key={a.feature}
                onClick={() => {
                  filter(features.filter((f) => f !== a.feature));
                  go("results");
                }}
              >
                Убрать «{a.feature}» · найдено {a.count}
              </button>
            ))}
            <button
              className="primary"
              onClick={() => {
                reset();
                only(false);
                go("results");
              }}
            >
              Показать все учреждения
            </button>
          </div>
        ) : (
          <div className={map ? "split" : ""}>
            {map && <CampusMap rows={rows} open={open} />}
            <div className="cards">
              {groups.map((group) => (
                <InstitutionCard key={group[0].institution} group={group} />
              ))}
            </div>
          </div>
        )}
        {mixed && !saved && (
          <label className="exampleSwitch">
            <input
              type="checkbox"
              checked={includeDemo}
              onChange={() => {
                reset();
                setIncludeDemo(!includeDemo);
              }}
            />
            Показывать учебные примеры
          </label>
        )}
        {demo && (!mixed || includeDemo || saved) && (
          <p className="note">
            «Альфа», «Бета» и «Гамма» — демонстрационные учреждения с условными
            адресами и метками.
          </p>
        )}
      </section>
    </>
  );
}
