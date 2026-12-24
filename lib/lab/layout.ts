import { ringAt } from "./scene";
import type { GlyphName, NodeKind, Scene, SceneLink, SceneNode, TagTone, Tone } from "./types";

/** Pure geometry for the isometric stage: no DOM, so scenes can also be checked in a script. */

export type Pt = [number, number];
/** left, top, right, bottom */
export type Box = [number, number, number, number];

export const CELL = 168;
const CX = CELL * Math.cos(Math.PI / 6);
const CY = CELL / 2;

/** Scenes are written on a grid of whole numbers; one step on it is this many cells. */
export const SPREAD = 1.42;

/** Cell coordinates (and a height in pixels) to the drawing plane. */
export const project = (x: number, y: number, z = 0): Pt => [(x - y) * CX, (x + y) * CY - z];
/** Scene coordinates to the drawing plane. */
export const place = ([x, y]: Pt, z = 0): Pt => project(x * SPREAD, y * SPREAD, z);

type Shape = "book" | "stack" | "slab" | "shelf" | "zone" | "ring";
type KindSpec = { shape: Shape; tone: Tone; glyph: GlyphName; label: string; hx: number; hy: number; h: number };

const book = (tone: Tone, glyph: GlyphName, label: string, h = 34): KindSpec => ({ shape: "book", tone, glyph, label, hx: 0.29, hy: 0.29, h });

export const KINDS: Record<NodeKind, KindSpec> = {
  users: { shape: "slab", tone: "ink", glyph: "users", label: "Users", hx: 0.38, hy: 0.38, h: 9 },
  client: { shape: "slab", tone: "ink", glyph: "browser", label: "Browser", hx: 0.29, hy: 0.29, h: 13 },
  phone: { shape: "slab", tone: "ink", glyph: "phone", label: "Phone", hx: 0.29, hy: 0.21, h: 11 },
  dns: book("ochre", "sign", "DNS", 26),
  cdn: book("orange", "globe", "CDN", 28),
  balancer: book("orange", "fork", "Load balancer", 24),
  gateway: book("orange", "gate", "Gateway", 28),
  server: book("blue", "server", "App server", 36),
  service: book("blue", "hex", "Service", 32),
  worker: book("green", "gear", "Worker", 30),
  scheduler: book("green", "clock", "Scheduler", 28),
  monitor: book("ochre", "pulse", "Monitoring", 28),
  auth: book("violet", "key", "Auth", 30),
  search: book("green", "lens", "Search index", 32),
  model: book("violet", "spark", "Model", 34),
  external: book("ink", "out", "Third party", 28),
  cache: book("green", "bolt", "Cache", 18),
  lock: book("violet", "lock", "Lock service", 26),
  db: { shape: "stack", tone: "plum", glyph: "db", label: "Database", hx: 0.29, hy: 0.29, h: 51 },
  store: { shape: "stack", tone: "ochre", glyph: "box", label: "Object store", hx: 0.29, hy: 0.29, h: 51 },
  queue: { shape: "shelf", tone: "orange", glyph: "tray", label: "Queue", hx: 0.46, hy: 0.19, h: 44 },
  log: { shape: "shelf", tone: "violet", glyph: "log", label: "Event log", hx: 0.46, hy: 0.19, h: 44 },
  zone: { shape: "zone", tone: "ink", glyph: "flag", label: "", hx: 1, hy: 1, h: 0 },
  ring: { shape: "ring", tone: "ink", glyph: "hex", label: "", hx: 1, hy: 1, h: 0 },
};

/** Kind defaults with the node's own overrides applied. */
export function specOf(node: SceneNode): KindSpec {
  const base = KINDS[node.kind];
  const spec = { ...base, tone: node.tone ?? base.tone, glyph: node.icon ?? base.glyph, label: node.label ?? base.label };
  if (node.kind === "zone") [spec.hx, spec.hy] = [((node.size?.[0] ?? 2) * SPREAD) / 2, ((node.size?.[1] ?? 2) * SPREAD) / 2];
  if (node.kind === "ring") spec.hx = spec.hy = (node.radius ?? 1) * SPREAD;
  return spec;
}

export const isFloor = (node: SceneNode) => node.kind === "zone" || node.kind === "ring";
export const tagOf = (node: SceneNode): { text: string; tone: TagTone } | null =>
  !node.tag ? null : typeof node.tag === "string" ? { text: node.tag, tone: "plain" } : { text: node.tag.text, tone: node.tag.tone ?? "plain" };

/* ------------------------------------------------------------------ */
/* Text plates                                                         */
/* ------------------------------------------------------------------ */

// Labels are set in a monospaced face, so widths can be computed instead of measured.
const LABEL_CHAR = 6.75;
const SMALL_CHAR = 5.85;

export type Plate = { w: number; h: number; label: string; sub?: string; load?: number };

export function plateOf(node: SceneNode): Plate | null {
  if (isFloor(node)) return null;
  const label = specOf(node).label;
  const w = Math.max(label.length * LABEL_CHAR, (node.sub?.length ?? 0) * SMALL_CHAR, node.load === undefined ? 0 : 74);
  const h = (label ? 13 : 0) + (node.sub ? 12 : 0) + (node.load === undefined ? 0 : 11);
  return { w: w + 14, h: h + 6, label, sub: node.sub, load: node.load };
}

export const tagSize = (text: string) => ({ w: text.length * SMALL_CHAR + 18, h: 19 });
export const linkLabelSize = (text: string) => ({ w: text.length * SMALL_CHAR + 14, h: 17 });

/** Where the label plate hangs (below the front corner) and the tag floats (above the back corner). */
export function anchors(node: SceneNode): { plate: Pt; tag: Pt } {
  const { hx, hy, h, shape } = specOf(node);
  const front = project(hx, hy);
  const back = project(-hx, -hy, h);
  const figures = shape === "slab" && node.kind === "users" ? 26 : 0;
  return { plate: [front[0], front[1] + 9], tag: [0, back[1] - 9 - figures] };
}

/* ------------------------------------------------------------------ */
/* Links                                                               */
/* ------------------------------------------------------------------ */

const GAP = 0.055;

/** A footprint in cells. `rise` is how much floor its height hides behind it. */
type Body = { x: number; y: number; hx: number; hy: number; rise: number };
export const bodyOf = (node: SceneNode, at: Pt = node.at): Body => {
  const { hx, hy, h } = specOf(node);
  return { x: at[0] * SPREAD, y: at[1] * SPREAD, hx, hy, rise: node.state === "ghost" ? 0 : h / CELL };
};

/** Orthogonal route between two footprints, in cell coordinates. */
export function route(a: Body, b: Body, mode?: SceneLink["route"]): Pt[] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const sx = Math.sign(dx) || 1;
  const sy = Math.sign(dy) || 1;
  const outX = (n: Body, dir: number): number => n.x + dir * (n.hx + GAP + (dir < 0 ? n.rise : 0));
  const outY = (n: Body, dir: number): number => n.y + dir * (n.hy + GAP + (dir < 0 ? n.rise : 0));

  if (Math.abs(dy) < 0.02 && mode !== "y" && mode !== "s") return [[outX(a, sx), a.y], [outX(b, -sx), b.y]];
  if (Math.abs(dx) < 0.02 && mode !== "x" && mode !== "z") return [[a.x, outY(a, sy)], [b.x, outY(b, -sy)]];

  const roomX = Math.abs(dx) - a.hx - b.hx;
  const roomY = Math.abs(dy) - a.hy - b.hy;
  const pick = mode ?? (roomX >= 0.2 && (Math.abs(dx) >= Math.abs(dy) * 0.6 || roomY < 0.2) ? "z" : roomY >= 0.2 ? "s" : "x");
  switch (pick) {
    case "x":
      return [[outX(a, sx), a.y], [b.x, a.y], [b.x, outY(b, -sy)]];
    case "y":
      return [[a.x, outY(a, sy)], [a.x, b.y], [outX(b, -sx), b.y]];
    case "s": {
      const mid = (outY(a, sy) + outY(b, -sy)) / 2;
      return [[a.x, outY(a, sy)], [a.x, mid], [b.x, mid], [b.x, outY(b, -sy)]];
    }
    default: {
      const mid = (outX(a, sx) + outX(b, -sx)) / 2;
      return [[outX(a, sx), a.y], [mid, a.y], [mid, b.y], [outX(b, -sx), b.y]];
    }
  }
}

export const linkPoints = (a: Body, b: Body, mode?: SceneLink["route"]): Pt[] => route(a, b, mode).map(([x, y]) => project(x, y));

export function pathLength(pts: Pt[]): number {
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return total;
}

export function pointAt(pts: Pt[], distance: number): Pt {
  let left = Math.max(0, distance);
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    const len = Math.hypot(bx - ax, by - ay);
    if (left <= len && len > 0) return [ax + ((bx - ax) * left) / len, ay + ((by - ay) * left) / len];
    left -= len;
  }
  return pts[pts.length - 1];
}

/* ------------------------------------------------------------------ */
/* Scene layout                                                        */
/* ------------------------------------------------------------------ */

export const overlap = (a: Box, b: Box): number =>
  Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
export const area = (b: Box): number => (b[2] - b[0]) * (b[3] - b[1]);
export const union = (boxes: Box[]): Box =>
  boxes.reduce((u, b) => [Math.min(u[0], b[0]), Math.min(u[1], b[1]), Math.max(u[2], b[2]), Math.max(u[3], b[3])], [Infinity, Infinity, -Infinity, -Infinity]);

const centred = ([x, y]: Pt, w: number, h: number): Box => [x - w / 2, y - h / 2, x + w / 2, y + h / 2];

/** The drawn silhouette of a node, slightly inset because its corners are empty. */
export function silhouette(node: SceneNode): Box {
  const [ox, oy] = place(node.at);
  const { hx, hy, h } = specOf(node);
  const left = project(-hx, hy)[0];
  const right = project(hx, -hy)[0];
  const extra = node.kind === "users" ? 24 : 0;
  return [ox + left, oy + project(-hx, -hy, h)[1] - extra, ox + right, oy + project(hx, hy)[1]];
}

export type Layout = {
  bounds: Box;
  /** Every box that must stay clear of a docked note. */
  boxes: Box[];
  nodes: Record<string, Box>;
  plates: Record<string, Box>;
  tags: Record<string, Box>;
  links: Record<string, Pt[]>;
  linkLabels: Record<string, { at: Pt; box: Box }>;
};

/** Positions everything in a scene. `k` is the text scale (text grows as the camera zooms out). */
export function layout(scene: Scene, k = 1): Layout {
  const nodes: Layout["nodes"] = {};
  const plates: Layout["plates"] = {};
  const tags: Layout["tags"] = {};
  const boxes: Box[] = [];

  for (const [id, node] of Object.entries(scene.nodes)) {
    const [ox, oy] = place(node.at);
    const box = silhouette(node);
    nodes[id] = box;
    if (node.kind === "zone") {
      // A zone only claims its outline's corners; its middle holds other nodes.
      const { hx, hy } = specOf(node);
      for (const [x, y] of [[-hx, -hy], [hx, -hy], [hx, hy], [-hx, hy]]) {
        const p = project(node.at[0] * SPREAD + x, node.at[1] * SPREAD + y);
        boxes.push(centred(p, 4, 4));
      }
      continue;
    }
    if (node.kind === "ring") {
      for (let deg = 0; deg < 360; deg += 30) {
        const p = place(ringAt(node.at, node.radius ?? 1, deg));
        boxes.push(centred(p, 6, 6));
      }
      for (const mark of node.marks ?? []) {
        if (!mark.label) continue;
        const size = linkLabelSize(mark.label);
        const p = place(ringAt(node.at, (node.radius ?? 1) + 0.13, mark.deg));
        const labelBox = centred(p, size.w * k, size.h * k);
        plates[`${id}:${mark.deg}`] = labelBox;
        boxes.push(labelBox);
      }
      continue;
    }
    boxes.push(box);
    const { plate: plateAt, tag: tagAt } = anchors(node);
    const plate = plateOf(node);
    if (plate && plate.h > 6) {
      const x = ox + plateAt[0];
      const y = oy + plateAt[1];
      plates[id] = [x - (plate.w * k) / 2, y, x + (plate.w * k) / 2, y + plate.h * k];
      boxes.push(plates[id]);
    }
    const tag = tagOf(node);
    if (tag) {
      const size = tagSize(tag.text);
      const x = ox + tagAt[0];
      const y = oy + tagAt[1];
      tags[id] = [x - (size.w * k) / 2, y - size.h * k, x + (size.w * k) / 2, y];
      boxes.push(tags[id]);
    }
  }

  const links: Layout["links"] = {};
  for (const link of scene.links) {
    const a = scene.nodes[link.from];
    const b = scene.nodes[link.to];
    if (!a || !b) continue;
    links[link.id] = linkPoints(bodyOf(a), bodyOf(b), link.route);
    for (const [x, y] of links[link.id]) boxes.push([x - 4, y - 4, x + 4, y + 4]);
  }

  // Link labels try a few spots along the line and keep the least crowded one.
  const linkLabels: Layout["linkLabels"] = {};
  const solid = [...Object.entries(nodes).filter(([id]) => !isFloor(scene.nodes[id])).map(([, b]) => b), ...Object.values(plates), ...Object.values(tags)];
  for (const link of scene.links) {
    if (!link.label || !links[link.id]) continue;
    const size = linkLabelSize(link.label);
    const pts = links[link.id];
    const total = pathLength(pts);
    let best: { at: Pt; box: Box; cost: number } | null = null;
    for (const t of [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8]) {
      const [px, py] = pointAt(pts, total * t);
      for (const [dx, dy] of [[0, 0], [0, -14], [0, 14], [size.w / 2 + 8, 10], [-size.w / 2 - 8, 10], [size.w / 2 + 8, -10], [-size.w / 2 - 8, -10]]) {
        const at: Pt = [px + dx * k, py + dy * k];
        const box = centred(at, size.w * k, size.h * k);
        const crowd = solid.reduce((sum, b) => sum + overlap(box, b), 0) + Object.values(linkLabels).reduce((sum, l) => sum + overlap(box, l.box) * 2, 0);
        const cost = crowd * 4 + Math.abs(t - 0.5) * 160 + Math.hypot(dx, dy) * 2;
        if (!best || cost < best.cost) best = { at, box, cost };
      }
    }
    linkLabels[link.id] = { at: best!.at, box: best!.box };
    boxes.push(best!.box);
  }

  return { bounds: boxes.length ? union(boxes) : [-100, -60, 100, 60], boxes, nodes, plates, tags, links, linkLabels };
}

/* ------------------------------------------------------------------ */
/* Camera                                                              */
/* ------------------------------------------------------------------ */

export type Corner = "tr" | "bl" | "br" | "tl";
export type Camera = { x: number; y: number; w: number; h: number };
export type Plan = { cam: Camera; zoom: number; k: number; corner: Corner; layout: Layout };
export type Insets = { top: number; right: number; bottom: number; left: number };

const MAX_ZOOM = 1.15;

function fitTo(bounds: Box, width: number, height: number, inset: Insets): { cam: Camera; zoom: number } {
  const w = Math.max(1, bounds[2] - bounds[0]);
  const h = Math.max(1, bounds[3] - bounds[1]);
  const innerW = Math.max(60, width - inset.left - inset.right);
  const innerH = Math.max(60, height - inset.top - inset.bottom);
  const zoom = Math.min(MAX_ZOOM, innerW / w, innerH / h);
  const cx = (bounds[0] + bounds[2]) / 2 - (inset.left - inset.right) / 2 / zoom;
  const cy = (bounds[1] + bounds[3]) / 2 - (inset.top - inset.bottom) / 2 / zoom;
  return { cam: { x: cx - width / zoom / 2, y: cy - height / zoom / 2, w: width / zoom, h: height / zoom }, zoom };
}

/** Text keeps its size on screen, up to a point, however far the camera pulls back. */
const textScale = (zoom: number) => Math.min(2.1, Math.max(0.92, 0.98 / zoom));

/** Picks the camera for one scene, keeping the previous one when the new content still sits well inside it. */
export function planScene(scene: Scene, width: number, height: number, inset: Insets, note: { w: number; h: number } | null, prev: Plan | null): Plan {
  let k = 1;
  let shape = layout(scene, k);
  let { cam, zoom } = fitTo(shape.bounds, width, height, inset);
  for (let i = 0; i < 2 && Math.abs(textScale(zoom) - k) > 0.02; i++) {
    k = textScale(zoom);
    shape = layout(scene, k);
    ({ cam, zoom } = fitTo(shape.bounds, width, height, inset));
  }

  if (prev && prev.zoom / zoom > 0.8 && prev.zoom / zoom <= 1.001) {
    const held = layout(scene, prev.k);
    const [l, t, r, b] = held.bounds;
    const p = prev.cam;
    const m = (px: number) => px / prev.zoom;
    const inside = l >= p.x + m(inset.left * 0.6) && r <= p.x + p.w - m(inset.right * 0.6) && t >= p.y + m(inset.top * 0.85) && b <= p.y + p.h - m(inset.bottom * 0.7);
    if (inside) [cam, zoom, k, shape] = [p, prev.zoom, prev.k, held];
  }

  let corner: Corner = prev?.corner ?? "tr";
  if (note) {
    const corners = [...new Set<Corner>([corner, "tr", "bl", "br", "tl"])];
    /** How much of the diagram the card would hide in this corner, in screen pixels: words count most. */
    const hidden = (c: Corner) => {
      const w = note.w / zoom;
      const h = note.h / zoom;
      const x = c[1] === "r" ? cam.x + cam.w - w - 12 / zoom : cam.x + 12 / zoom;
      const y = c[0] === "t" ? cam.y + inset.top / zoom : cam.y + cam.h - h - inset.bottom / zoom;
      const card: Box = [x, y, x + w, y + h];
      const words = [...Object.values(shape.plates), ...Object.values(shape.tags), ...Object.values(shape.linkLabels).map((l) => l.box)];
      const sum = (boxes: Box[]) => boxes.reduce((total, box) => total + overlap(card, box), 0) * zoom * zoom;
      return sum(shape.boxes) + sum(words) * 12;
    };
    const enough = note.w * note.h * 0.03;
    const roomiest = () => corners.reduce((best, c) => (hidden(c) < hidden(best) - 1 ? c : best));
    corner = roomiest();
    if (hidden(corner) > enough) {
      // No free corner: shift and shrink the diagram as little as possible until one is.
      const start = k;
      let best: { cam: Camera; zoom: number; k: number; shape: Layout; corner: Corner } | null = null;
      for (const c of corners) {
        for (const side of [c[1] === "r" ? "right" : "left", c[0] === "t" ? "top" : "bottom"] as const) {
          const whole = side === "right" || side === "left" ? note.w + 26 - inset[side] : note.h + 12;
          for (const share of [0.25, 0.5, 0.75, 1]) {
            const kept = { ...inset, [side]: inset[side] + whole * share };
            shape = layout(scene, start);
            ({ cam, zoom } = fitTo(shape.bounds, width, height, kept));
            k = textScale(zoom);
            shape = layout(scene, k);
            ({ cam, zoom } = fitTo(shape.bounds, width, height, kept));
            if (hidden(c) > enough) continue;
            if (!best || zoom > best.zoom * 1.02) best = { cam, zoom, k, shape, corner: c };
            break;
          }
        }
      }
      if (best) ({ cam, zoom, k, shape, corner } = best);
      else corner = roomiest();
    }
  }
  return { cam, zoom, k, corner, layout: shape };
}

/* ------------------------------------------------------------------ */
/* Lint                                                                */
/* ------------------------------------------------------------------ */

/** Reports things that would look wrong on stage; used by the content check. */
export function lintScene(scene: Scene): string[] {
  const issues: string[] = [];
  const at = planScene(scene, 860, 560, { top: 76, right: 20, bottom: 48, left: 20 }, null, null).layout;
  const ids = Object.keys(scene.nodes).filter((id) => !isFloor(scene.nodes[id]));
  const pairs = <T,>(list: T[]) => list.flatMap((a, i) => list.slice(i + 1).map((b) => [a, b] as const));

  for (const [a, b] of pairs(ids)) {
    const p = bodyOf(scene.nodes[a]);
    const q = bodyOf(scene.nodes[b]);
    if (Math.abs(p.x - q.x) < p.hx + q.hx + 0.04 && Math.abs(p.y - q.y) < p.hy + q.hy + 0.04) issues.push(`nodes "${a}" and "${b}" sit on top of each other`);
  }
  const texts = [
    ...Object.entries(at.plates).map(([id, box]) => ({ name: `label of "${id}"`, owner: id.split(":")[0], box })),
    ...Object.entries(at.tags).map(([id, box]) => ({ name: `tag of "${id}"`, owner: id, box })),
    ...Object.entries(at.linkLabels).map(([id, l]) => ({ name: `label of link ${id}`, owner: "", box: l.box })),
  ];
  for (const [a, b] of pairs(texts)) {
    if (overlap(a.box, b.box) > 0.12 * Math.min(area(a.box), area(b.box))) issues.push(`${a.name} covers ${b.name}`);
  }
  for (const text of texts) {
    for (const id of ids) {
      if (id !== text.owner && overlap(text.box, at.nodes[id]) > 0.45 * area(text.box)) issues.push(`${text.name} covers node "${id}"`);
    }
  }
  for (const link of scene.links) {
    const a = scene.nodes[link.from];
    const b = scene.nodes[link.to];
    if (!a || !b) continue;
    const pts = route(bodyOf(a), bodyOf(b), link.route);
    for (const id of ids) {
      if (id === link.from || id === link.to) continue;
      const n = bodyOf(scene.nodes[id]);
      const hit = pts.some((p, i) => {
        if (!i) return false;
        const q = pts[i - 1];
        return Math.max(p[0], q[0]) > n.x - n.hx && Math.min(p[0], q[0]) < n.x + n.hx && Math.max(p[1], q[1]) > n.y - n.hy && Math.min(p[1], q[1]) < n.y + n.hy;
      });
      if (hit) issues.push(`link ${link.id} runs through node "${id}"`);
    }
  }
  return issues;
}
