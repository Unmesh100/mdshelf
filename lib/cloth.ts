/**
 * The cloth each book is bound in. A book's `accent` in books.json picks its
 * cloth; `on` is the text colour that reads on it, `deep`, `mid` and `light` are
 * the tones its cover is printed in, and `ink` / `inkDark` are the versions
 * used for small text on the light and dark page.
 */
export type Cloth = { on: string; deep: string; mid: string; light: string; ink: string; inkDark: string };

const CLOTH: Record<string, Cloth> = {
  // cobalt
  "#2443d6": { on: "#ffffff", deep: "#1a319f", mid: "#6b83f2", light: "#ffffff", ink: "#2443d6", inkDark: "#9db0ff" },
  // teal
  "#0f5f6e": { on: "#ffffff", deep: "#0a434f", mid: "#3a8a96", light: "#e9f6f4", ink: "#0f5f6e", inkDark: "#74c7d3" },
  // vermilion
  "#e8552b": { on: "#1b1210", deep: "#a83210", mid: "#f58c66", light: "#fff1ea", ink: "#b13c13", inkDark: "#ff9d7c" },
  // burgundy
  "#7d1f3f": { on: "#ffffff", deep: "#561129", mid: "#c26a86", light: "#ffe9ee", ink: "#7d1f3f", inkDark: "#f19ab7" },
  // lavender
  "#b8a6f0": { on: "#17122b", deep: "#6a52b8", mid: "#8d77d6", light: "#ffffff", ink: "#5b42ad", inkDark: "#c6b8fb" },
  // marigold
  "#f1b52b": { on: "#1c1608", deep: "#b77a06", mid: "#f8d27a", light: "#fffaf0", ink: "#875700", inkDark: "#f4c453" },
  // leaf
  "#1f7a52": { on: "#ffffff", deep: "#145238", mid: "#5fae8b", light: "#eaf7f0", ink: "#1b6e49", inkDark: "#7ed3a8" },
};

export const clothOf = (accent: string): Cloth =>
  CLOTH[accent] ?? {
    on: "#ffffff",
    deep: `color-mix(in oklab, ${accent} 72%, black)`,
    mid: `color-mix(in oklab, ${accent} 60%, white)`,
    light: `color-mix(in oklab, ${accent} 8%, white)`,
    ink: accent,
    inkDark: `color-mix(in oklab, ${accent} 48%, white)`,
  };
