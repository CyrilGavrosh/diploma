import { words, normalize } from "../catalog/match";
import { useState } from "react";
import { ChevronDown, Search, GraduationCap, ExternalLink } from "lucide-react";
import type { SiteDetails } from "./types";
import { useCatalog } from "../catalog/CatalogProvider";

function duration(n: number | null) {
  if (!n) return "";
  const y = Math.floor(n / 12),
    m = n % 12;
  return [
    y ? y + " " + (y === 1 ? "год" : y < 5 ? "года" : "лет") : "",
    m ? m + " мес." : "",
  ]
    .filter(Boolean)
    .join(" ");
}
export default function Programs({
  info,
  names,
}: {
  info: SiteDetails;
  names: string[];
}) {
  const { spec, groups, matches, mode: catalogMode, page } = useCatalog();
  const options = Array.from(new Set(info.admissions.map((a) => a.mode__name)));
  const current = groups.find((g) => g[0].institution === page)?.[0];
  const [mode, setMode] = useState(
    current && options.includes(catalogMode) ? catalogMode : "",
  );
  const [query, search] = useState(
    current ? spec || matches.get(current.id)?.needed.join(" ") || "" : "",
  );
  const list = names
    .map((name) => ({
      name,
      rows: info.admissions.filter(
        (a) =>
          a.program__specialty__name === name &&
          (!mode || mode === a.mode__name),
      ),
    }))
    .filter(
      ({ name, rows }) =>
        (!mode || rows.length) &&
        words(query).every((t) =>
          normalize([name, ...rows.map((a) => a.profiles)].join(" ")).includes(
            t,
          ),
        ),
    );
  return (
    <section id="courses">
      <h2>
        Специальности <small>{names.length}</small>
      </h2>
      <div className="programBar">
        <label>
          <Search />
          <input
            type="search"
            aria-label="Поиск специальности или профиля"
            placeholder="Найти специальность или профиль"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        {options.length > 1 && (
          <div className="modes">
            {["", ...options].map((m) => (
              <button
                key={m}
                aria-pressed={mode === m}
                onClick={() => setMode(m)}
              >
                {m || "Все формы"}
              </button>
            ))}
          </div>
        )}
      </div>
      <div role="status" className="srText">
        Найдено специальностей: {list.length}
      </div>
      <div className="programList">
        {list.map(({ name, rows }) => (
          <details key={name}>
            <summary>
              <span className="degreeIcon">
                <GraduationCap />
              </span>
              <strong>{name}</strong>
              <span className="degreeMeta">
                {rows.length
                  ? rows
                      .filter((a) => a.year === rows[0].year)
                      .map((a) =>
                        [a.mode__name, duration(a.months)]
                          .filter(Boolean)
                          .join(" · "),
                      )
                      .join(" / ")
                  : "Сведения уточняются"}
              </span>
              <ChevronDown />
            </summary>
            <div className="requirements">
              {rows.map((a) => (
                <div key={a.mode__name + a.year}>
                  <b>
                    Набор {a.year} · {a.mode__name} форма{" "}
                    {a.months && " · " + duration(a.months)}
                  </b>
                  {a.profiles && <p>{a.profiles}</p>}
                  <p>
                    {a.requirements || "Условия приёма уточняйте в учреждении."}
                  </p>
                </div>
              ))}
              <a href="#contacts">Уточнить условия поступления →</a>
            </div>
          </details>
        ))}
        {!list.length && (
          <div className="requirements">
            {names.length ? (
              <>
                <p>По этим условиям ничего не найдено.</p>
                <button
                  onClick={() => {
                    search("");
                    setMode("");
                  }}
                >
                  Показать все специальности
                </button>
              </>
            ) : (
              <a href="#contacts">Запросить перечень в учреждении</a>
            )}
          </div>
        )}
      </div>
      <div className="programLinks">
        {info.source.startsWith("https://") && (
          <a href={info.source}>
            Источник сведений <ExternalLink />
          </a>
        )}{" "}
      </div>
    </section>
  );
}
