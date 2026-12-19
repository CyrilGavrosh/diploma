import { focusTarget } from "../ui/focus";
import Feedback from "../account/Feedback";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Heart,
  MapPin,
  ExternalLink,
  Phone,
  GraduationCap,
  ArrowUpRight,
} from "lucide-react";
import { useCatalog } from "../catalog/CatalogProvider";
import CampusMap from "../catalog/CampusMap";
import Gallery from "./Gallery";
import AccessPanel from "./AccessPanel";
import { date, type SiteDetails } from "./types";

export default function InstitutionPage({ id }: { id: number }) {
  const { canApply, data, error, go, open, favs, favorite, toggle } =
    useCatalog();
  const [info, set] = useState<SiteDetails>(),
    [failed, fail] = useState(false),
    [active, choose] = useState<number>();
  const rows = useMemo(
    () => data?.items.filter((x) => x.institution === id) || [],
    [data, id],
  );
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/institutions/" + id + "/", { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then(set)
      .catch(() => {
        if (!controller.signal.aborted) fail(true);
      });
    return () => controller.abort();
  }, [id]);
  useEffect(() => {
    if (info) document.title = info.title + " · Шанс";
    return () => {
      document.title = "Шанс · Каталог";
    };
  }, [info]);
  useEffect(() => {
    if (info && data && location.hash)
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, [info, data]);
  const b = rows.find((x) => x.id === active) || rows[0];
  if (failed || error || (data && !b))
    return (
      <main className="wrap">
        <p role="alert">Страница недоступна.</p>
        <a href="/">В каталог</a>
      </main>
    );
  if (!info || !data)
    return (
      <main className="wrap" role="status">
        Загружаем сведения об учреждении…
      </main>
    );
  const record = info.buildings.find((x) => x.id === b.id);
  const jump = (bid: number) => {
    choose(bid);
    focusTarget(document.getElementById("access"));
  };
  return (
    <main className="wrap profile">
      <button className="back" onClick={() => go("results")}>
        <ArrowLeft />К списку учреждений
      </button>
      <section className="profileHero">
        <div>
          <span className="place">
            <MapPin />
            {b.city} · {b.kind}
          </span>
          <h1>{b.name}</h1>
          <p className="fullTitle">
            {info.title !== b.name ? info.title : b.kind}
          </p>
          <p>{b.description}</p>
          <div className="tools">
            {b.website.startsWith("https://") && (
              <a
                className="primary"
                href={b.website}
                target="_blank"
                rel="noreferrer"
              >
                Сайт учреждения <ArrowUpRight />
              </a>
            )}
            {canApply && (
              <button
                aria-pressed={favs.includes(id)}
                onClick={() => favorite(id)}
              >
                <Heart fill={favs.includes(id) ? "currentColor" : "none"} />
                {favs.includes(id) ? "В избранном" : "В избранное"}
              </button>
            )}
          </div>
        </div>
        <Gallery uploads={info.photos} website={b.website} id={id} />
      </section>
      <div className="anchors">
        {[
          ["courses", "Специальности"],
          ["locations", "Корпуса и карта"],
          ["access", "Доступность"],
          ["contacts", "Контакты"],
        ].map(([key, title]) => (
          <a key={key} href={"#" + key}>
            {title}
          </a>
        ))}
      </div>
      <section id="courses">
        <h2>
          Специальности <small>{b.specialties.length}</small>
        </h2>
        <p>
          Выборка программ учреждения. Место занятий и условия нового набора
          уточняйте в приёмной комиссии.
        </p>
        <div className="courses">
          {b.specialties.map((s) => (
            <div key={s}>
              <GraduationCap />
              <h3>{s}</h3>
              {info.admissions
                .filter((a) => a.program__specialty__name === s)
                .map((a) => (
                  <div key={a.mode__name + a.year}>
                    <strong>
                      {a.mode__name} форма · {a.year}
                    </strong>
                    <p>{a.requirements}</p>
                  </div>
                ))}
            </div>
          ))}
        </div>
        {info.source.startsWith("https://") && (
          <a className="source" href={info.source}>
            Источник сведений о программах <ExternalLink />
          </a>
        )}
      </section>
      <section id="locations">
        <h2>Корпуса и карта</h2>
        <p>Выберите адрес, чтобы увидеть условия именно в этом здании.</p>
        <div className="campusLayout">
          <div>
            {rows.map((r, i) => (
              <button
                key={r.id}
                aria-pressed={r.id === b.id}
                onClick={() => choose(r.id)}
              >
                <b>{i + 1}</b>
                <span>
                  {info.buildings.find((x) => x.id === r.id)?.label || r.city}
                  <small>{r.address}</small>
                </span>
              </button>
            ))}
            <a href="#access">Условия по выбранному адресу ↓</a>
            {b.lat != null && b.lng != null && (
              <a
                href={
                  "https://www.openstreetmap.org/?mlat=" +
                  b.lat +
                  "&mlon=" +
                  b.lng +
                  "#map=18/" +
                  b.lat +
                  "/" +
                  b.lng
                }
                target="_blank"
                rel="noreferrer"
              >
                Открыть на карте <ExternalLink />
              </a>
            )}
          </div>
          <CampusMap rows={rows} open={open} onBuilding={jump} />
        </div>
      </section>
      {record && (
        <AccessPanel building={b} info={record} features={data.features} />
      )}
      {canApply && <Feedback id={id} title={b.name} />}
      {info.reviews?.length > 0 && (
        <section id="reviews">
          <h2>Отзывы</h2>
          {info.reviews.map((review, i) => (
            <article key={i}>
              <small>{date(review.created_at)}</small>
              <p>{review.text}</p>
            </article>
          ))}
        </section>
      )}
      <section id="contacts">
        <h2>Контакты и проживание</h2>
        <div className="courses">
          {info.contacts.map((c) => (
            <div key={c.department + c.phone}>
              <Phone />
              <h3>{c.department}</h3>
              {c.phone && (
                <a href={"tel:" + c.phone.replace(/[^+0-9]/g, "")}>{c.phone}</a>
              )}
              {c.email && <a href={"mailto:" + c.email}>{c.email}</a>}
              <p>{c.hours}</p>
            </div>
          ))}
          <div>
            <h3>Общежитие</h3>
            <p>
              {info.support || "Сведения о проживании пока не предоставлены."}
            </p>
          </div>
        </div>
        {info.documents.map(
          (d) =>
            d.url.startsWith("https://") && (
              <a className="source" key={d.url} href={d.url}>
                {d.title} № {d.number} · {date(d.adopted)}
              </a>
            ),
        )}
        <p>
          Карточка обновлена {date(info.updated)}.{" "}
          {info.verified
            ? "Проверена " + date(info.verified)
            : "Подтверждения от учреждения пока нет."}
        </p>
      </section>
      <button className="back" onClick={() => go("results")}>
        <ArrowLeft />
        Вернуться к подбору
      </button>
    </main>
  );
}
