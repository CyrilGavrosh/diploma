import type { Building, Catalog } from "./types";
export const normalize = (text: string) =>
  text
    .toLowerCase()
    .replaceAll("ё", "е")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
export function words(query: string) {
  return normalize(query).split(" ").filter(Boolean);
}
export function match(
  b: Building,
  data: Catalog,
  q: string,
  spec: string,
  mode: string,
) {
  const school = normalize(
    [b.name, b.fullName, b.city, b.address, b.kind].join(" "),
  );
  const tokens = words(q);
  const needed = tokens.filter((t) => !school.includes(t));
  const courses = data.courses?.[b.institution] || [];
  const names = b.specialties.filter((name) => {
    if (spec && name !== spec) return false;
    const buildings = data.locations?.[b.institution]?.[name];
    if (
      (spec || needed.length || mode) &&
      buildings?.length &&
      !buildings.includes(b.id)
    )
      return false;
    const options = courses.filter(
      (c) => c.name === name && (!mode || c.mode === mode),
    );
    if (mode && !options.length) return false;
    return (
      needed.every((t) => normalize(name).includes(t)) ||
      options.some((c) => {
        const text = normalize(name + " " + c.profile);
        return needed.every((t) => text.includes(t));
      })
    );
  });
  if (!names.length && (needed.length || mode || spec)) return null;
  const title = normalize(q);
  const score = !title
    ? 0
    : normalize(b.name) === title
      ? 3
      : names.some((n) => normalize(n).startsWith(title))
        ? 2
        : normalize(b.fullName).includes(title)
          ? 1
          : 0;
  return { names, score, needed };
}
