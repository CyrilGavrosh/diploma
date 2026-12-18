export const themes = {
  standard: ["Стандартная", "#fff", "#5246df"],
  dark: ["Тёмная", "#17192c", "#f7f6ff"],
  cream: ["Кремовая", "#fff1d3", "#56351d"],
  contrast: ["Чёрное на белом", "#fff", "#000"],
  yellow: ["Жёлтое на чёрном", "#000", "#ffe75a"],
} as const;
export type Display = {
  theme: keyof typeof themes;
  font_percent: number;
  interface_percent: number;
  spacious: boolean;
  underline_links: boolean;
  reduce_motion: boolean;
};
export const defaults: Display = {
  theme: "standard",
  font_percent: 100,
  interface_percent: 100,
  spacious: false,
  underline_links: false,
  reduce_motion: false,
};
export const storageKey = "chance.display.v1";
export function guestSettings(): Display {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
    if (
      saved &&
      Object.hasOwn(themes, saved.theme) &&
      [100, 125, 150, 175, 200].includes(saved.font_percent) &&
      [100, 125, 150].includes(saved.interface_percent)
    )
      return { ...defaults, ...saved };
    if (localStorage.chanceContrast === "true")
      return { ...defaults, theme: "contrast" };
  } catch {
    /* Browser storage can be disabled. */
  }
  return defaults;
}
export function applyDisplay(settings: Display) {
  const root = document.documentElement;
  root.dataset.theme = settings.theme;
  root.style.fontSize = settings.font_percent + "%";
  root.style.setProperty("--ui", String(settings.interface_percent / 100));
  root.toggleAttribute("data-size", settings.interface_percent > 100);
  root.toggleAttribute(
    "data-large",
    settings.font_percent > 100 ||
      settings.interface_percent > 100 ||
      settings.spacious,
  );
  root.toggleAttribute("data-wide", settings.font_percent >= 150);
  root.toggleAttribute("data-spaced", settings.spacious);
  root.toggleAttribute("data-links", settings.underline_links);
  if (root.hasAttribute("data-still") !== settings.reduce_motion) {
    root.toggleAttribute("data-still", settings.reduce_motion);
    window.dispatchEvent(new Event("chance-motion"));
  }
}
