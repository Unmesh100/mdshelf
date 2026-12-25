// Every figure is drawn once, on paper, in content/. The site shows it on a
// white page and on a dark one, so each drawing is recoloured twice: `light`
// swaps the warm paper and inks for the page's neutrals, `dark` turns the scale
// of lightness round, which keeps every pair of colours as far apart as before.

const NEUTRAL = { "#f7f4ec": "#f3f5f6", "#1c1a17": "#14181b", "#6b665c": "#525d64", "#8a8478": "#68737a" };

const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const gamma = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

export function toOklch(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => linear(parseInt(hex.slice(i, i + 2), 16) / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(a, bb), Math.atan2(bb, a)];
}

function toRgb(L, C, h) {
  const a = C * Math.cos(h);
  const b = C * Math.sin(h);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

/** The nearest colour a screen can show: chroma gives way, lightness and hue stay. */
export function fromOklch(L, C, h) {
  let rgb = toRgb(L, C, h);
  while (C > 0 && rgb.some((c) => c < -0.0005 || c > 1.0005)) rgb = toRgb(L, (C = Math.max(0, C - 0.004)), h);
  return "#" + rgb.map((c) => Math.round(255 * gamma(Math.min(1, Math.max(0, c)))).toString(16).padStart(2, "0")).join("");
}

/** The warm greys of the paper become the cool ones of the page; real colours keep their hue. */
function light(hex) {
  if (NEUTRAL[hex]) return NEUTRAL[hex];
  const [L, C, h] = toOklch(hex);
  const warm = h > 1 && h < 2.2 && C < 0.03;
  return warm ? fromOklch(L, Math.min(C, 0.008) * (L > 0.97 ? 0.3 : 1), 4.1) : hex;
}

function dark(hex) {
  const [L, C, h] = toOklch(light(hex));
  // Paper (0.97) lands on the dark page's surface (0.25), ink (0.2) near white.
  // The middle of the scale is lifted, so accents stay bright enough to draw with.
  const middle = Math.sin(Math.PI * Math.min(1, Math.max(0, (L - 0.2) / 0.75)));
  const turned = Math.min(0.95, 1.142 - 0.92 * L + 0.06 * middle);
  // Pale tints carry little colour; as deep tints they need a touch more to read as the same hue.
  const chroma = L > 0.85 ? C * 1.5 : C * 0.92;
  return fromOklch(turned, chroma, h);
}

const cache = { light: new Map(), dark: new Map() };
const TURN = { light, dark };

/** Recolours one SVG. Only hex colours in attributes are touched, never text. */
export function recolor(svg, theme) {
  return svg.replace(/="(#[0-9a-f]{3,8})"/gi, (whole, found) => {
    let hex = found.toLowerCase();
    if (hex.length === 4) hex = "#" + [...hex.slice(1)].map((c) => c + c).join("");
    const base = hex.slice(0, 7);
    if (!cache[theme].has(base)) cache[theme].set(base, TURN[theme](base));
    return `="${cache[theme].get(base)}${hex.slice(7)}"`;
  });
}
