import {
  Heart,
  MapPin,
  ArrowUpRight,
  Check,
  Scale,
  BookOpen,
} from "lucide-react";
import { useCatalog } from "../catalog/CatalogProvider";
import type { Building } from "../catalog/types";
import { photos } from "../institution/photos";
import CampusArt from "./CampusArt";
export default function InstitutionCard({ group }: { group: Building[] }) {
  const {
    spec,
    q,
    canApply,
    favs,
    favorite,
    toggle,
    open,
    compare,
    setCompare,
    data,
    map,
  } = useCatalog();
  const b = group[0],
    id = b.institution;
  const photo = photos(b.website)[0];
  const highlighted =
    b.specialties.find((s) => s === spec) ||
    b.specialties.find((s) =>
      [s, ...(data?.profiles?.[id]?.[s] || [])]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
    ) ||
    b.specialties[0];
  const selected = compare.includes(id);
  return (
    <article className="school">
      <div className="cover">
        {!map &&
          (photo ? (
            <img className="campus" src={photo.src} alt={photo.alt} />
          ) : (
            <CampusArt variant={id % 3} />
          ))}
        <span className="location">
          <MapPin />
          {[...new Set(group.map((x) => x.city))].join(", ")}
        </span>
        {canApply && (
          <button
            className="heart"
            aria-label={"Избранное — " + b.name}
            aria-pressed={favs.includes(id)}
            onClick={() => favorite(id)}
          >
            <Heart fill={favs.includes(id) ? "currentColor" : "none"} />
          </button>
        )}
      </div>
      {photo && !map && (
        <small className="credit">
          Фото <a href={photo.original}>Homoatrox</a> ·{" "}
          <a
            href={
              "https://creativecommons.org/licenses/by-sa/" +
              photo.license +
              "/"
            }
          >
            CC BY-SA {photo.license}
          </a>
        </small>
      )}
      <h3>
        <button onClick={() => open(id)}>
          {photo ? b.name : b.kind + " «" + b.name + "»"}
        </button>
      </h3>
      <p>
        <BookOpen />
        {highlighted || "Специальности уточняются"}
        {b.specialties.length > 1 && (
          <span className="moreDegrees">ещё {b.specialties.length - 1}</span>
        )}
      </p>
      <div className="tags">
        {group.map((x) => (
          <div key={x.id}>
            <small>{x.address}</small>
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
      <div className="cardActions">
        <button aria-label={"Подробнее — " + b.name} onClick={() => open(id)}>
          Подробнее <ArrowUpRight />
        </button>
        <button
          disabled={!selected && compare.length >= 3}
          aria-label={(selected ? "Выбрано" : "Сравнить") + " — " + b.name}
          aria-pressed={selected}
          onClick={() => setCompare(toggle(compare, id))}
        >
          <Scale />
          {selected ? "Выбрано" : "Сравнить"}
        </button>
      </div>
    </article>
  );
}
