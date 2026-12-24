import { GLYPHS } from "./glyphs";
import { anchors, CELL, plateOf, project, specOf, SPREAD, tagOf, tagSize, type Pt } from "./layout";
import { ringAt } from "./scene";
import type { GlyphName, SceneNode } from "./types";

/**
 * How the Lab draws. Machines are books lying on the reading table: a coloured
 * cover with the glyph stamped on it, a spine facing left, page edges facing
 * right. Databases are stacks of volumes, queues are shelves that fill up.
 * Everything returns SVG markup around a local origin (the centre of the footprint).
 */

const n1 = (v: number) => Math.round(v * 10) / 10;
const poly = (pts: Pt[]) => `M${pts.map(([x, y]) => `${n1(x)} ${n1(y)}`).join("L")}Z`;
const line = (a: Pt, b: Pt) => `M${n1(a[0])} ${n1(a[1])}L${n1(b[0])} ${n1(b[1])}`;
export const escapeXml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** A glyph laid flat on a surface at height z. */
function stamp(glyph: GlyphName, z: number, size: number, at: Pt = [0, 0], cls = "lab-stamp"): string {
  const s = (size * CELL) / 24;
  const c = Math.cos(Math.PI / 6);
  const [x, y] = project(at[0], at[1], z);
  return `<path class="${cls}" d="${GLYPHS[glyph]}" transform="translate(${n1(x)} ${n1(y)}) matrix(${(s * c).toFixed(4)} ${(s / 2).toFixed(4)} ${(-s * c).toFixed(4)} ${(s / 2).toFixed(4)} 0 0) translate(-12 -12)"/>`;
}

const shadow = (hx: number, hy: number, spread = 0.07) =>
  `<path class="lab-shadow" d="${poly([project(-hx, hy + spread), project(-hx + spread, hy + spread * 1.7), project(hx + spread, hy + spread * 1.7), project(hx + spread * 1.7, hy + spread), project(hx + spread * 1.7, -hy + spread), project(hx, -hy)])}"/>`;

/** One closed book, its bottom at height z. */
function volume(hx: number, hy: number, z: number, h: number, shift: Pt = [0, 0]): string {
  const p = (x: number, y: number, up: number) => project(x + shift[0], y + shift[1], z + up);
  const cover = Math.min(4, h * 0.2);
  const inset = 0.022;
  const pages = [cover + 3, h - cover - 3];
  const rules: string[] = [];
  for (let up = pages[0]; up <= pages[1]; up += 4) rules.push(line(p(hx - inset, hy - inset, up), p(hx - inset, -hy + 0.01, up)));
  const band = (from: number, to: number) => poly([p(-hx + from, hy, 0), p(-hx + to, hy, 0), p(-hx + to, hy, h), p(-hx + from, hy, h)]);
  const w = hx * 2;
  return [
    // page block, then the covers that overhang it
    `<path class="lab-pages" d="${poly([p(hx - inset, hy, 0), p(hx - inset, -hy, 0), p(hx - inset, -hy, h), p(hx - inset, hy, h)])}"/>`,
    `<path class="lab-rules" d="${rules.join("")}"/>`,
    `<path class="lab-cover lab-shade-2" d="${poly([p(hx, hy, 0), p(hx, -hy, 0), p(hx, -hy, cover), p(hx, hy, cover)])}"/>`,
    `<path class="lab-cover lab-shade-2" d="${poly([p(hx, hy, h - cover), p(hx, -hy, h - cover), p(hx, -hy, h), p(hx, hy, h)])}"/>`,
    // spine with two raised bands
    `<path class="lab-cover lab-shade-1" d="${poly([p(-hx, hy, 0), p(hx, hy, 0), p(hx, hy, h), p(-hx, hy, h)])}"/>`,
    h > 14 ? `<path class="lab-band" d="${band(w * 0.14, w * 0.18)}${band(w * 0.82, w * 0.86)}"/>` : "",
    // front cover
    `<path class="lab-cover" d="${poly([p(-hx, -hy, h), p(hx, -hy, h), p(hx, hy, h), p(-hx, hy, h)])}"/>`,
    `<path class="lab-edge" d="${line(p(-hx, hy, h), p(hx, hy, h))}${line(p(hx, hy, h), p(hx, -hy, h))}"/>`,
  ].join("");
}

const frame = (hx: number, hy: number, h: number, inset = 0.05) =>
  `<path class="lab-frame" d="${poly([project(-hx + inset, -hy + inset, h), project(hx - inset, -hy + inset, h), project(hx - inset, hy - inset, h), project(-hx + inset, hy - inset, h)])}"/>`;

function slab(hx: number, hy: number, h: number): string {
  return [
    `<path class="lab-card-r" d="${poly([project(hx, hy, 0), project(hx, -hy, 0), project(hx, -hy, h), project(hx, hy, h)])}"/>`,
    `<path class="lab-card-l" d="${poly([project(-hx, hy, 0), project(hx, hy, 0), project(hx, hy, h), project(-hx, hy, h)])}"/>`,
    `<path class="lab-card" d="${poly([project(-hx, -hy, h), project(hx, -hy, h), project(hx, hy, h), project(-hx, hy, h)])}"/>`,
  ].join("");
}

/** A turned-wood pawn standing at (x, y). */
function pawn(x: number, y: number, z: number, tone: number): string {
  const [px, py] = project(x, y, z);
  return `<g class="lab-pawn lab-pawn-${tone % 4}" transform="translate(${n1(px)} ${n1(py)})"><path d="M-7 0c0 2.200 3.100 4 7 4s7-1.800 7-4c0-2-2-3-3.200-6L3-14h-6l-.8 8C-5-3-7-2-7 0Z"/><circle cy="-18.500" r="5.200"/></g>`;
}

function crowd(count: number, h: number, half: number): string {
  const cols = Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / cols);
  const step = (half * 2 - 0.2) / Math.max(1, cols - 1 || 1);
  const spots: { x: number; y: number; i: number }[] = [];
  for (let i = 0; i < count; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    spots.push({ x: (col - (cols - 1) / 2) * Math.min(step, 0.22), y: (row - (rows - 1) / 2) * Math.min(step, 0.22), i });
  }
  return spots.sort((a, b) => a.x + a.y - b.x - b.y).map((s) => pawn(s.x, s.y, h, s.i * 3 + Math.floor(s.i / 3))).join("");
}

function shelf(hx: number, hy: number, items: number, slots: number): string {
  const base = 7;
  const pad = 0.05;
  const pitch = (hx * 2 - pad * 2) / slots;
  const width = pitch * 0.74;
  const depth = hy * 0.72;
  const out: string[] = [slab(hx, hy, base)];
  for (let i = 0; i < slots; i++) {
    const x0 = -hx + pad + i * pitch;
    const full = Math.min(1, Math.max(0, items - i));
    out.push(`<path class="lab-slot" d="${line(project(x0 + width / 2, -depth, base), project(x0 + width / 2, depth, base))}"/>`);
    if (full <= 0.02) continue;
    const h = (30 + ((i * 7) % 3) * 4) * full;
    const p = (x: number, y: number, up: number) => project(x, y, base + up);
    out.push(
      `<path class="lab-cover lab-shade-2" d="${poly([p(x0 + width, depth, 0), p(x0 + width, -depth, 0), p(x0 + width, -depth, h), p(x0 + width, depth, h)])}"/>`,
      `<path class="lab-cover lab-shade-1" d="${poly([p(x0, depth, 0), p(x0 + width, depth, 0), p(x0 + width, depth, h), p(x0, depth, h)])}"/>`,
      `<path class="lab-pages" d="${poly([p(x0, -depth, h), p(x0 + width, -depth, h), p(x0 + width, depth, h), p(x0, depth, h)])}"/>`,
    );
  }
  return out.join("");
}

function halo(hx: number, hy: number, grow = 0.075): string {
  return poly([project(-hx - grow, -hy - grow), project(hx + grow, -hy - grow), project(hx + grow, hy + grow), project(-hx - grow, hy + grow)]);
}

/** The body of a node. `fill` may be fractional while a shelf is filling. */
export function drawNode(node: SceneNode, fill = node.fill?.[0] ?? 0): string {
  const { shape, hx, hy, h, glyph, label } = specOf(node);

  if (shape === "zone") {
    const [x, y] = project(-hx + 0.1, hy - 0.08);
    return `<path class="lab-zone" d="${poly([project(-hx, -hy), project(hx, -hy), project(hx, hy), project(-hx, hy)])}"/>${
      label ? `<text class="lab-zone-label${/^\S*\d\S*$/.test(label) ? " is-code" : ""}" transform="translate(${n1(x)} ${n1(y)}) matrix(0.866 0.5 -0.866 0.5 0 0)">${escapeXml(label)}</text>` : ""
    }`;
  }
  if (shape === "ring") {
    const around = (r: number) => poly(Array.from({ length: 72 }, (_, i) => project(...ringAt([0, 0], r, i * 5))));
    const marks = (node.marks ?? [])
      .map((m) => {
        const [x, y] = project(...ringAt([0, 0], hx, m.deg));
        return `<ellipse class="lab-mark tone-${m.tone ?? "ink"}" cx="${n1(x)}" cy="${n1(y)}" rx="8" ry="4.800"/>`;
      })
      .join("");
    return `<path class="lab-ring" d="${around(hx)}"/>${marks}`;
  }

  const pulse = `<path class="lab-pulse" d="${halo(hx, hy)}"/>`;
  if (node.state === "ghost") {
    return `${pulse}<path class="lab-ghost" d="${halo(hx, hy, 0)}"/>${stamp(glyph, 0, 0.3, [0, 0], "lab-stamp-ink")}`;
  }
  const hot = node.state === "hot" ? `<path class="lab-hot" d="${halo(hx, hy, 0.1)}"/>` : "";
  let body: string;
  switch (shape) {
    case "stack": {
      const each = h / 3;
      body = [volume(hx, hy, 0, each, [0.015, 0]), volume(hx, hy, each, each, [-0.02, 0.012]), volume(hx, hy, each * 2, each, [0.004, -0.008]), stamp(glyph, h, 0.32)].join("");
      break;
    }
    case "slab":
      body = slab(hx, hy, h) + (node.kind === "users" ? crowd(Math.min(12, Math.max(1, node.count ?? 5)), h, hx) : frame(hx, hy, h, 0.04) + stamp(glyph, h, 0.3, [0, 0], "lab-stamp-ink"));
      break;
    case "shelf":
      body = shelf(hx, hy, fill, node.fill?.[1] ?? 6);
      break;
    default:
      body = volume(hx, hy, 0, h) + frame(hx, hy, h) + stamp(glyph, h, 0.32);
  }
  const cross = node.state === "down" ? `<path class="lab-cross" d="${line(project(-0.13, 0, h), project(0.13, 0, h))}${line(project(0, -0.13, h), project(0, 0.13, h))}"/>` : "";
  return `${pulse}${hot}${shadow(hx, hy)}<g class="lab-body">${body}</g>${cross}`;
}

/** Label plate with its gauge: drawn on top of the machines and never skewed. */
export function drawPlate(node: SceneNode, load = node.load): string {
  if (node.kind === "ring") {
    return (node.marks ?? [])
      .filter((m) => m.label)
      .map((m) => {
        const [x, y] = project(...ringAt([0, 0], ((node.radius ?? 1) + 0.13) * SPREAD, m.deg));
        const w = m.label!.length * 5.85 + 14;
        return `<g data-at="${n1(x)} ${n1(y)}"><rect class="lab-tag" x="${n1(-w / 2)}" y="-8.500" width="${n1(w)}" height="17" rx="8.500"/><text class="lab-tag-text" y="3.500">${escapeXml(m.label!)}</text></g>`;
      })
      .join("");
  }
  const { plate: at } = anchors(node);
  const plate = plateOf(node);
  const out: string[] = [];
  if (plate && plate.h > 6) {
    let y = 13;
    const rows: string[] = [`<rect class="lab-plate" x="${n1(-plate.w / 2)}" width="${n1(plate.w)}" height="${plate.h}" rx="4"/>`];
    if (plate.label) {
      rows.push(`<text class="lab-label" y="${y}">${escapeXml(plate.label)}</text>`);
      y += 12;
    }
    if (plate.sub) {
      rows.push(`<text class="lab-sub" y="${y}">${escapeXml(plate.sub)}</text>`);
      y += 11;
    }
    if (load !== undefined) {
      const level = load >= 85 ? "bad" : load >= 65 ? "warn" : "good";
      rows.push(
        `<rect class="lab-gauge" x="-37" y="${y - 6}" width="46" height="4" rx="2"/><rect class="lab-gauge-fill is-${level}" x="-37" y="${y - 6}" width="${n1((46 * Math.min(100, Math.max(3, load))) / 100)}" height="4" rx="2"/><text class="lab-gauge-text" x="37" y="${y - 0.5}">${Math.round(load)}%</text>`,
      );
    }
    out.push(`<g data-at="${n1(at[0])} ${n1(at[1])}">${rows.join("")}</g>`);
  }
  return out.join("");
}

/** The pill above a node. Tags sit over every plate, so news is never hidden behind a name. */
export function drawTag(node: SceneNode): string {
  const tag = tagOf(node);
  if (!tag) return "";
  const { tag: at } = anchors(node);
  const { w, h } = tagSize(tag.text);
  return `<g data-at="${n1(at[0])} ${n1(at[1])}"><rect class="lab-tag is-${tag.tone}" x="${n1(-w / 2)}" y="${-h}" width="${n1(w)}" height="${h}" rx="${h / 2}"/><text class="lab-tag-text is-${tag.tone}" y="-6">${escapeXml(tag.text)}</text></g>`;
}
