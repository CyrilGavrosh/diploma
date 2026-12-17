import type { Building } from "../catalog/types";
import {
  Heart,
  Landmark,
  School,
  MapPin,
  BookOpen,
  Check,
  ArrowUpRight,
} from "lucide-react";
import { useCatalog } from "../catalog/CatalogProvider";
export default function InstitutionCard({ group }: { group: Building[] }) {
  const { open, favs, save, toggle, data } = useCatalog();
  const b = group[0];
  const favorite = (b: Building) => (
    <button
      className="heart"
      aria-label={"Избранное — " + b.name}
      aria-pressed={favs.includes(b.institution)}
      onClick={() => save(toggle(favs, b.institution))}
    >
      <Heart fill={favs.includes(b.institution) ? "currentColor" : "none"} />
    </button>
  );

  return (
    <>
      <article key={b.institution}>
        <div className="row">
          <i className={"icon c" + (b.institution % 3)}>
            {b.kind === "Колледж" ? (
              <School />
            ) : b.institution % 2 ? (
              <Landmark />
            ) : (
              <BookOpen />
            )}
          </i>
          <div>
            <h3>
              <button onClick={() => open(b.institution)}>
                {b.kind} «{b.name}»
              </button>
            </h3>
            <div className="sub">
              <MapPin />
              {[...new Set(group.map((x) => x.city))].join(", ")}
            </div>
          </div>
          {favorite(b)}
        </div>
        <p>{b.specialties.join(" · ") || "Специальности уточняются"}</p>
        <div className="tags">
          {group.map((x) => (
            <div key={x.id}>
              {group.length > 1 && <small>{x.address}</small>}
              {data?.features
                .filter((f) => x.conditions[f])
                .map((f) => (
                  <span key={f}>
                    <Check />
                    {f}
                  </span>
                ))}
            </div>
          ))}
        </div>
        <button className="more" onClick={() => open(b.institution)}>
          Подробнее <ArrowUpRight />
        </button>
      </article>
    </>
  );
}
