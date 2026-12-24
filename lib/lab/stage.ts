import { drawNode, drawPlate, drawTag, escapeXml } from "./art";
import { bodyOf, CELL, isFloor, linkLabelSize, linkPoints, pathLength, place, planScene, pointAt, specOf, type Camera, type Corner, type Insets, type Plan, type Pt } from "./layout";
import type { PacketKind, Scene, SceneFlow, SceneLink, SceneNode } from "./types";

/**
 * The animated diagram. Give it a list of scenes to frame, then `goTo` any of
 * them: nodes that exist in both scenes glide, new ones drop in, old ones lift
 * off, links draw themselves and packets start to travel once things settle.
 */

export type StageOptions = {
  /** Room to leave for whatever floats over the stage; asked again on every resize. */
  insets: () => Insets;
  /** Size of the docked note, if a scene has one. */
  noteSize?: (scene: Scene) => { w: number; h: number } | null;
  onPlan?: (plan: { corner: Corner }) => void;
  onZoom?: (zoomed: boolean) => void;
  onSwipe?: (direction: 1 | -1) => void;
  onPick?: (id: string) => void;
};

type Pose = { x: number; y: number; lift: number; alpha: number; load: number; fill: number };
type Tween<T> = { from: T; to: T; start: number; dur: number; ease: (t: number) => number; gone?: boolean };
type NodeView = { id: string; node: SceneNode; pose: Pose; tween: Tween<Pose> | null; body: SVGGElement; plate: SVGGElement; tag: SVGGElement; drawn: Record<"body" | "plate" | "tag", string> };
type LinkView = { link: SceneLink; group: SVGGElement; line: SVGPathElement; heads: SVGPathElement; pts: Pt[]; draw: number; tween: Tween<number> | null };
type Packet = { el: SVGGElement; legs: Pt[][]; lengths: number[]; leg: number; at: number; wait: number; kind: PacketKind; flow: SceneFlow; returning: boolean };

const NS = "http://www.w3.org/2000/svg";
const TIME = { exit: 260, move: 640, enter: 520, stagger: 70, draw: 420 };
const SPEED: Record<PacketKind, number> = { req: 150, res: 165, write: 140, event: 150, slow: 62, bad: 140, ping: 200 };
const MAX_PACKETS = 70;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const n1 = (v: number) => Math.round(v * 10) / 10;

function el<K extends keyof SVGElementTagNameMap>(tag: K, cls: string, parent?: Element): SVGElementTagNameMap[K] {
  const node = document.createElementNS(NS, tag);
  if (cls) node.setAttribute("class", cls);
  parent?.appendChild(node);
  return node;
}

const poseOf = (node: SceneNode): Pose => ({ x: node.at[0], y: node.at[1], lift: 0, alpha: 1, load: node.load ?? 0, fill: node.fill?.[0] ?? 0 });
const samePose = (a: Pose, b: Pose) => a.x === b.x && a.y === b.y && a.lift === b.lift && a.alpha === b.alpha && a.load === b.load && a.fill === b.fill;

/** Polyline with rounded corners. */
function roundedPath(pts: Pt[], radius = 11): string {
  let d = `M${n1(pts[0][0])} ${n1(pts[0][1])}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]];
    const before = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const after = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const r = Math.min(radius, before / 2, after / 2);
    if (r < 0.5) {
      d += `L${n1(b[0])} ${n1(b[1])}`;
      continue;
    }
    const p: Pt = [mix(b[0], a[0], r / before), mix(b[1], a[1], r / before)];
    const q: Pt = [mix(b[0], c[0], r / after), mix(b[1], c[1], r / after)];
    d += `L${n1(p[0])} ${n1(p[1])}Q${n1(b[0])} ${n1(b[1])} ${n1(q[0])} ${n1(q[1])}`;
  }
  const end = pts[pts.length - 1];
  return `${d}L${n1(end[0])} ${n1(end[1])}`;
}

function arrowhead(tip: Pt, from: Pt): string {
  const len = Math.hypot(tip[0] - from[0], tip[1] - from[1]) || 1;
  const [ux, uy] = [(tip[0] - from[0]) / len, (tip[1] - from[1]) / len];
  const [bx, by] = [tip[0] - ux * 10, tip[1] - uy * 10];
  return `M${n1(tip[0])} ${n1(tip[1])}L${n1(bx - uy * 4)} ${n1(by + ux * 4)}L${n1(bx + uy * 4)} ${n1(by - ux * 4)}Z`;
}

const PACKET_ART: Record<PacketKind, string> = {
  req: '<circle r="5"/>',
  res: '<circle r="5"/>',
  slow: '<circle r="5.500"/>',
  bad: '<path d="M-5 0 0-5 5 0 0 5Z"/>',
  write: '<rect x="-4.500" y="-4.500" width="9" height="9" rx="1.500"/>',
  event: '<path d="M0-6 5.500 4.500h-11Z"/>',
  ping: '<circle r="4"/>',
};

let serial = 0;

export class Stage {
  readonly svg: SVGSVGElement;
  private host: HTMLElement;
  private opts: StageOptions;
  private layers: Record<"zones" | "links" | "packets" | "nodes" | "labels" | "plates" | "tags", SVGGElement>;
  private grid: SVGRectElement;
  private vignette: SVGRectElement;

  private nodes = new Map<string, NodeView>();
  private links = new Map<string, LinkView>();
  private packets: Packet[] = [];
  private flows: { flow: SceneFlow; due: number; count: number }[] = [];

  private scenes: Scene[] = [];
  private plans = new Map<Scene, Plan>();
  private scene: Scene | null = null;
  private cam: Camera = { x: -400, y: -250, w: 800, h: 500 };
  private k = 1;
  private camTween: Tween<Camera & { k: number }> | null = null;
  /** The reader's own zoom on top of the planned camera. */
  private view: { zoom: number; cx: number; cy: number } | null = null;
  private settleAt = 0;
  private settled = true;

  private paused = false;
  private frameId = 0;
  private last = 0;
  private visible = true;
  private reduced: MediaQueryList;
  private size = "";
  private cleanup: (() => void)[] = [];
  private pickable = false;

  constructor(host: HTMLElement, opts: StageOptions) {
    this.host = host;
    this.opts = opts;
    this.reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const id = `lab${++serial}`;
    this.svg = el("svg", "lab-svg");
    this.svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
    const half = CELL / 2;
    const w = half * Math.cos(Math.PI / 6) * 2;
    this.svg.innerHTML = `<defs>
      <pattern id="${id}-grid" width="${w}" height="${half}" patternUnits="userSpaceOnUse"><path class="lab-grid" d="M0 ${half / 2}L${w / 2} 0L${w} ${half / 2}L${w / 2} ${half}Z"/></pattern>
      <radialGradient id="${id}-fade"><stop class="lab-fade-in" offset="0.35"/><stop class="lab-fade-out" offset="1"/></radialGradient>
    </defs>`;
    this.grid = el("rect", "", this.svg);
    this.grid.setAttribute("fill", `url(#${id}-grid)`);
    this.vignette = el("rect", "", this.svg);
    this.vignette.setAttribute("fill", `url(#${id}-fade)`);
    this.layers = {
      zones: el("g", "", this.svg),
      links: el("g", "", this.svg),
      packets: el("g", "", this.svg),
      nodes: el("g", "", this.svg),
      labels: el("g", "", this.svg),
      plates: el("g", "lab-over", this.svg),
      tags: el("g", "lab-over", this.svg),
    };
    host.appendChild(this.svg);
    this.bindGestures();

    const resize = new ResizeObserver(() => {
      const size = `${host.clientWidth}x${host.clientHeight}`;
      if (!host.clientWidth || size === this.size) return;
      this.size = size;
      this.refit();
    });
    resize.observe(host);
    const seen = new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      this.wake();
    });
    seen.observe(host);
    const onVisibility = () => this.wake();
    document.addEventListener("visibilitychange", onVisibility);
    this.cleanup.push(
      () => resize.disconnect(),
      () => seen.disconnect(),
      () => document.removeEventListener("visibilitychange", onVisibility),
    );
  }

  destroy() {
    cancelAnimationFrame(this.frameId);
    this.frameId = 0;
    for (const fn of this.cleanup) fn();
    this.cleanup = [];
    this.svg.remove();
  }

  /* ---------------------------------------------------------------- */
  /* Public controls                                                   */
  /* ---------------------------------------------------------------- */

  /** Plans the camera for a sequence of scenes so that it moves as little as possible between them. */
  frame(scenes: Scene[]) {
    this.scenes = scenes;
    this.replan();
  }

  goTo(scene: Scene, { instant = false } = {}) {
    if (this.reduced.matches) instant = true;
    this.finish();
    this.clearPackets();
    this.flows = [];
    const plan = this.planFor(scene);
    const now = performance.now();
    const next = scene.nodes;

    const leaving = [...this.nodes.keys()].filter((id) => !next[id]);
    const moving = Object.keys(next).filter((id) => this.nodes.has(id) && !samePose(this.nodes.get(id)!.pose, poseOf(next[id])));
    const entering = Object.keys(next)
      .filter((id) => !this.nodes.has(id))
      .sort((a, b) => next[a].at[0] + next[a].at[1] - next[b].at[0] - next[b].at[1]);

    const moveAt = leaving.length ? TIME.exit * 0.5 : 0;
    const enterAt = moving.length || this.nodes.size > leaving.length ? moveAt + (moving.length ? TIME.move * 0.6 : 120) : 0;
    const ready: Record<string, number> = {};
    let end = moveAt + (this.scene ? TIME.move : 0);

    for (const id of leaving) {
      const view = this.nodes.get(id)!;
      view.tween = { from: { ...view.pose }, to: { ...view.pose, alpha: 0, lift: 34 }, start: now, dur: TIME.exit, ease: easeInOut, gone: true };
    }
    for (const id of Object.keys(next)) {
      const view = this.nodes.get(id);
      if (!view) continue;
      const changed = view.node !== next[id];
      const kindChanged = view.node.kind !== next[id].kind;
      view.node = next[id];
      ready[id] = 0;
      if (moving.includes(id)) {
        view.tween = { from: { ...view.pose }, to: poseOf(next[id]), start: now + moveAt, dur: TIME.move, ease: easeInOut };
        ready[id] = moveAt + TIME.move;
      }
      if (changed) this.renderNode(view);
      if (kindChanged) this.pulse(view, moveAt);
    }
    entering.forEach((id, i) => {
      const to = poseOf(next[id]);
      const floor = isFloor(next[id]);
      const from: Pose = { ...to, alpha: 0, lift: floor ? 0 : 74, load: 0, fill: 0 };
      const view = this.addNode(id, next[id], from);
      const delay = enterAt + i * TIME.stagger;
      view.tween = { from, to, start: now + delay, dur: TIME.enter, ease: easeOut };
      ready[id] = delay + TIME.enter * 0.75;
      end = Math.max(end, delay + TIME.enter);
      if (this.scene) this.pulse(view, delay + TIME.enter * 0.6);
    });

    const wanted = new Map(scene.links.filter((l) => next[l.from] && next[l.to]).map((l) => [l.id, l]));
    for (const [id, view] of this.links) {
      if (!wanted.has(id)) view.tween = { from: view.draw, to: 0, start: now, dur: 220, ease: easeInOut, gone: true };
    }
    let order = 0;
    for (const [id, link] of wanted) {
      const existing = this.links.get(id);
      if (existing) {
        existing.link = link;
        this.styleLink(existing);
        continue;
      }
      const view = this.addLink(link);
      const delay = Math.max(ready[link.from] ?? 0, ready[link.to] ?? 0) + 40 + order++ * 50;
      view.tween = { from: 0, to: 1, start: now + delay, dur: TIME.draw, ease: easeInOut };
      end = Math.max(end, delay + TIME.draw);
    }

    const from = { ...this.shownCam(), k: this.k };
    this.clearView();
    this.camTween = this.scene ? { from, to: { ...plan.cam, k: plan.k }, start: now + moveAt * 0.6, dur: TIME.move, ease: easeInOut } : null;
    if (!this.camTween) this.setCam(plan.cam, plan.k);

    this.scene = scene;
    this.settled = false;
    this.settleAt = now + end;
    this.showLabels(plan, instant ? 0 : end - TIME.draw);
    this.sort();
    this.opts.onPlan?.({ corner: plan.corner });
    if (instant) this.finish();
    this.wake();
  }

  /** Plays the current scene again from an empty table. */
  replay(previous?: Scene) {
    const scene = this.scene;
    if (!scene) return;
    this.finish();
    if (previous) this.goTo(previous, { instant: true });
    else {
      for (const view of this.nodes.values()) this.dropNode(view);
      for (const view of this.links.values()) view.group.remove();
      this.links.clear();
      this.scene = null;
    }
    this.goTo(scene);
  }

  setPaused(paused: boolean) {
    this.paused = paused;
    if (paused && this.settled) this.layOutPackets();
    this.wake();
  }

  setPickable(ids: string[] | null) {
    this.pickable = !!ids;
    this.host.classList.toggle("is-pickable", this.pickable);
    this.pickIds = new Set(ids ?? []);
    for (const view of this.nodes.values()) this.markPickable(view);
  }
  private pickIds = new Set<string>();

  select(id: string | null) {
    for (const view of this.nodes.values()) view.body.classList.toggle("is-selected", view.id === id);
  }

  fit() {
    if (!this.view) return;
    const from = { ...this.shownCam(), k: this.k };
    this.clearView();
    this.camTween = { from, to: { ...this.cam, k: this.k }, start: performance.now(), dur: this.reduced.matches ? 1 : 320, ease: easeInOut };
    this.wake();
  }

  zoomBy(factor: number) {
    this.zoomAt(0.5, 0.5, factor);
  }

  /* ---------------------------------------------------------------- */
  /* Camera                                                            */
  /* ---------------------------------------------------------------- */

  private replan() {
    this.plans.clear();
    const [w, h] = [this.host.clientWidth, this.host.clientHeight];
    if (!w || !h) return;
    let prev: Plan | null = null;
    for (const scene of this.scenes) {
      prev = planScene(scene, w, h, this.opts.insets(), this.opts.noteSize?.(scene) ?? null, prev);
      this.plans.set(scene, prev);
    }
  }

  private planFor(scene: Scene): Plan {
    let plan = this.plans.get(scene);
    if (!plan) {
      plan = planScene(scene, this.host.clientWidth || 800, this.host.clientHeight || 500, this.opts.insets(), this.opts.noteSize?.(scene) ?? null, null);
      this.plans.set(scene, plan);
    }
    return plan;
  }

  private refit() {
    this.replan();
    if (!this.scene) return;
    this.clearView();
    const plan = this.planFor(this.scene);
    this.camTween = null;
    this.setCam(plan.cam, plan.k);
    this.showLabels(plan, 0);
    for (const view of this.nodes.values()) this.place(view);
    this.opts.onPlan?.({ corner: plan.corner });
    this.wake();
  }

  private shownCam(): Camera {
    if (!this.view) return this.cam;
    const w = this.cam.w / this.view.zoom;
    const h = this.cam.h / this.view.zoom;
    return { x: this.view.cx - w / 2, y: this.view.cy - h / 2, w, h };
  }

  private setCam(cam: Camera, k = this.k) {
    this.cam = cam;
    if (k !== this.k) {
      this.k = k;
      for (const view of this.nodes.values()) this.place(view);
    }
    const shown = this.shownCam();
    this.svg.setAttribute("viewBox", `${n1(shown.x)} ${n1(shown.y)} ${n1(shown.w)} ${n1(shown.h)}`);
    for (const rect of [this.grid, this.vignette]) {
      rect.setAttribute("x", String(n1(shown.x - 2)));
      rect.setAttribute("y", String(n1(shown.y - 2)));
      rect.setAttribute("width", String(n1(shown.w + 4)));
      rect.setAttribute("height", String(n1(shown.h + 4)));
    }
  }

  private setView(view: { zoom: number; cx: number; cy: number } | null) {
    const was = !!this.view;
    if (view) {
      const zoom = clamp(view.zoom, 1, 5);
      if (zoom < 1.01) view = null;
      else {
        const [w, h] = [this.cam.w / zoom, this.cam.h / zoom];
        view = {
          zoom,
          cx: clamp(view.cx, this.cam.x + w / 2, this.cam.x + this.cam.w - w / 2),
          cy: clamp(view.cy, this.cam.y + h / 2, this.cam.y + this.cam.h - h / 2),
        };
      }
    }
    this.view = view;
    this.setCam(this.cam);
    if (was !== !!view) {
      this.host.classList.toggle("is-zoomed", !!view);
      this.opts.onZoom?.(!!view);
    }
  }

  private clearView() {
    if (this.view) this.setView(null);
  }

  /** Zoom keeping the point at (fx, fy), as fractions of the stage, where it is. */
  private zoomAt(fx: number, fy: number, factor: number) {
    this.camTween = null;
    const shown = this.shownCam();
    const zoom = clamp((this.view?.zoom ?? 1) * factor, 1, 5);
    const [w, h] = [this.cam.w / zoom, this.cam.h / zoom];
    const [px, py] = [shown.x + fx * shown.w, shown.y + fy * shown.h];
    this.setView({ zoom, cx: px - fx * w + w / 2, cy: py - fy * h + h / 2 });
  }

  private panBy(dx: number, dy: number) {
    if (!this.view) return;
    const shown = this.shownCam();
    this.setView({ ...this.view, cx: this.view.cx - dx * shown.w, cy: this.view.cy - dy * shown.h });
  }

  private bindGestures() {
    const host = this.host;
    const active = new Map<number, Pt>();
    let start: { x: number; y: number; t: number; moved: boolean; pinched: boolean } | null = null;
    let lastTap = { t: 0, x: 0, y: 0 };
    const fraction = (x: number, y: number): Pt => {
      const r = host.getBoundingClientRect();
      return [(x - r.left) / r.width, (y - r.top) / r.height];
    };
    const on = <K extends keyof HTMLElementEventMap>(type: K, fn: (e: HTMLElementEventMap[K]) => void, options?: AddEventListenerOptions) => {
      host.addEventListener(type, fn, options);
      this.cleanup.push(() => host.removeEventListener(type, fn, options));
    };

    on("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      active.set(e.pointerId, [e.clientX, e.clientY]);
      if (active.size === 1) start = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false, pinched: false };
      else if (start) start.pinched = true;
      if (this.view || active.size > 1) host.setPointerCapture(e.pointerId);
    });
    on("pointermove", (e) => {
      const before = active.get(e.pointerId);
      if (!before || !start) return;
      const r = host.getBoundingClientRect();
      if (active.size >= 2) {
        const other = [...active].find(([id]) => id !== e.pointerId)![1];
        const was = Math.hypot(before[0] - other[0], before[1] - other[1]);
        const is = Math.hypot(e.clientX - other[0], e.clientY - other[1]);
        const [fx, fy] = fraction((e.clientX + other[0]) / 2, (e.clientY + other[1]) / 2);
        if (was > 0) this.zoomAt(fx, fy, is / was);
        this.panBy((e.clientX - before[0]) / 2 / r.width, (e.clientY - before[1]) / 2 / r.height);
      } else {
        if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 7) start.moved = true;
        if (this.view) {
          host.classList.add("is-dragging");
          this.panBy((e.clientX - before[0]) / r.width, (e.clientY - before[1]) / r.height);
        }
      }
      active.set(e.pointerId, [e.clientX, e.clientY]);
    });
    const release = (e: PointerEvent, cancelled: boolean) => {
      if (!active.delete(e.pointerId) || !start || active.size) return;
      host.classList.remove("is-dragging");
      const s = start;
      start = null;
      if (cancelled || s.pinched || e.pointerType === "mouse") return;
      const [dx, dy, dt] = [e.clientX - s.x, e.clientY - s.y, performance.now() - s.t];
      if (!this.view && dt < 700 && Math.abs(dx) > 48 && Math.abs(dy) < Math.abs(dx) * 0.6) {
        this.opts.onSwipe?.(dx < 0 ? 1 : -1);
      } else if (!s.moved && dt < 300) {
        if (performance.now() - lastTap.t < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 36) {
          this.toggleZoom(e.clientX, e.clientY);
          lastTap = { t: 0, x: 0, y: 0 };
        } else lastTap = { t: performance.now(), x: e.clientX, y: e.clientY };
      }
    };
    on("pointerup", (e) => release(e, false));
    on("pointercancel", (e) => release(e, true));
    let pointer = "mouse";
    on("pointerdown", (e) => void (pointer = e.pointerType));
    on("dblclick", (e) => {
      if (pointer === "mouse") this.toggleZoom(e.clientX, e.clientY);
    });
    on(
      "wheel",
      (e) => {
        const unit = e.deltaMode === 1 ? 16 : 1;
        const r = host.getBoundingClientRect();
        if (e.ctrlKey || e.metaKey) {
          const [fx, fy] = fraction(e.clientX, e.clientY);
          this.zoomAt(fx, fy, Math.exp(-e.deltaY * unit * 0.008));
        } else if (this.view) this.panBy((-e.deltaX * unit) / r.width, (-e.deltaY * unit) / r.height);
        else return;
        e.preventDefault();
        e.stopPropagation();
      },
      { passive: false },
    );

    const pickFrom = (target: EventTarget | null) => (target as Element | null)?.closest?.("[data-node]")?.getAttribute("data-node");
    on("click", (e) => {
      const id = this.pickable ? pickFrom(e.target) : null;
      if (id && this.pickIds.has(id)) this.opts.onPick?.(id);
    });
    on("keydown", (e) => {
      const id = this.pickable && (e.key === "Enter" || e.key === " ") ? pickFrom(e.target) : null;
      if (!id) return;
      e.preventDefault();
      e.stopPropagation();
      this.opts.onPick?.(id);
    });
  }

  private toggleZoom(x: number, y: number) {
    if (this.view) return this.fit();
    const r = this.host.getBoundingClientRect();
    this.zoomAt((x - r.left) / r.width, (y - r.top) / r.height, 2);
  }

  /* ---------------------------------------------------------------- */
  /* Nodes and links                                                   */
  /* ---------------------------------------------------------------- */

  private addNode(id: string, node: SceneNode, pose: Pose): NodeView {
    const body = el("g", "", isFloor(node) ? this.layers.zones : this.layers.nodes);
    const plate = el("g", "", this.layers.plates);
    const tag = el("g", "", this.layers.tags);
    for (const part of [body, plate, tag]) part.setAttribute("data-node", id);
    const view: NodeView = { id, node, pose: { ...pose }, tween: null, body, plate, tag, drawn: { body: "", plate: "", tag: "" } };
    this.nodes.set(id, view);
    this.renderNode(view);
    this.markPickable(view);
    return view;
  }

  private dropNode(view: NodeView) {
    for (const part of [view.body, view.plate, view.tag]) part.remove();
    this.nodes.delete(view.id);
  }

  private markPickable(view: NodeView) {
    const can = this.pickable && this.pickIds.has(view.id);
    view.body.classList.toggle("is-target", can);
    if (can) {
      view.body.setAttribute("tabindex", "0");
      view.body.setAttribute("role", "button");
      view.body.setAttribute("aria-label", specOf(view.node).label);
    } else for (const name of ["tabindex", "role", "aria-label"]) view.body.removeAttribute(name);
  }

  private renderNode(view: NodeView) {
    const { node, pose } = view;
    const art = { body: drawNode(node, pose.fill), plate: drawPlate(node, node.load === undefined ? undefined : pose.load), tag: drawTag(node) };
    const cls = `lab-node lab-${node.kind} tone-${specOf(node).tone}${node.state ? ` is-${node.state}` : ""}`;
    for (const part of ["body", "plate", "tag"] as const) if (art[part] !== view.drawn[part]) view[part].innerHTML = art[part];
    view.drawn = art;
    for (const name of [...view.body.classList]) if (name !== "is-selected" && name !== "is-target") view.body.classList.remove(name);
    view.body.classList.add(...cls.split(" "));
    this.place(view);
  }

  private place(view: NodeView) {
    const { x, y, lift, alpha } = view.pose;
    const [px, py] = place([x, y], lift);
    const at = `translate(${n1(px)} ${n1(py)})`;
    view.body.setAttribute("transform", at);
    view.body.setAttribute("opacity", String(Math.round(alpha * 100) / 100));
    for (const over of [view.plate, view.tag]) {
      over.setAttribute("transform", at);
      over.setAttribute("opacity", String(Math.round(Math.max(0, alpha * 1.6 - 0.6) * 100) / 100));
      for (const part of over.children) part.setAttribute("transform", `translate(${part.getAttribute("data-at")}) scale(${this.k.toFixed(3)})`);
    }
  }

  private pulse(view: NodeView, delay: number) {
    if (this.reduced.matches) return;
    const ring = view.body.querySelector<SVGPathElement>(".lab-pulse");
    ring?.animate([{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 0 }], { duration: 1500, delay: Math.max(0, delay), easing: "ease-out" });
  }

  /** Nearer nodes are drawn later. */
  private sort() {
    const views = [...this.nodes.values()].filter((v) => !isFloor(v.node));
    views.sort((a, b) => a.node.at[0] + a.node.at[1] - b.node.at[0] - b.node.at[1]);
    for (const view of views) this.layers.nodes.appendChild(view.body);
  }

  private addLink(link: SceneLink): LinkView {
    const group = el("g", "", this.layers.links);
    const line = el("path", "lab-line", group);
    const heads = el("path", "lab-heads", group);
    const view: LinkView = { link, group, line, heads, pts: [], draw: 0, tween: null };
    this.links.set(link.id, view);
    this.styleLink(view);
    return view;
  }

  private styleLink(view: LinkView) {
    view.group.setAttribute("class", `lab-link is-${view.link.style}`);
    this.traceLink(view);
  }

  private traceLink(view: LinkView) {
    const a = this.nodes.get(view.link.from);
    const b = this.nodes.get(view.link.to);
    if (!a || !b) return;
    view.pts = linkPoints(bodyOf(a.node, [a.pose.x, a.pose.y]), bodyOf(b.node, [b.pose.x, b.pose.y]), view.link.route);
    const { pts, draw } = view;
    view.line.setAttribute("d", roundedPath(pts));
    if (view.link.style === "solid" && draw < 1) {
      const total = pathLength(pts);
      view.line.setAttribute("stroke-dasharray", `${n1(total * draw)} ${n1(total + 20)}`);
      view.group.setAttribute("opacity", draw > 0 ? "1" : "0");
    } else {
      view.line.removeAttribute("stroke-dasharray");
      view.group.setAttribute("opacity", String(Math.round(draw * 100) / 100));
    }
    const tips: string[] = [];
    if (view.link.heads !== "none") tips.push(arrowhead(pts[pts.length - 1], pts[pts.length - 2]));
    if (view.link.heads === "both") tips.push(arrowhead(pts[0], pts[1]));
    view.heads.setAttribute("d", tips.join(""));
    view.heads.setAttribute("opacity", draw > 0.92 ? "1" : "0");
  }

  private showLabels(plan: Plan, delay: number) {
    const layer = this.layers.labels;
    layer.innerHTML = "";
    if (!this.scene) return;
    for (const link of this.scene.links) {
      const spot = plan.layout.linkLabels[link.id];
      if (!spot || !link.label) continue;
      const { w, h } = linkLabelSize(link.label);
      const group = el("g", `lab-link-label is-${link.style}`, layer);
      group.setAttribute("transform", `translate(${n1(spot.at[0])} ${n1(spot.at[1])}) scale(${plan.k.toFixed(3)})`);
      group.innerHTML = `<rect x="${n1(-w / 2)}" y="${-h / 2}" width="${n1(w)}" height="${h}" rx="3"/><text y="3.500">${escapeXml(link.label)}</text>`;
      if (delay > 0) group.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay, fill: "backwards" });
    }
  }

  /* ---------------------------------------------------------------- */
  /* Packets                                                           */
  /* ---------------------------------------------------------------- */

  private clearPackets() {
    for (const p of this.packets) p.el.remove();
    this.packets = [];
    this.layers.packets.innerHTML = "";
  }

  private legsFor(flow: SceneFlow, turn: number): Pt[][] | null {
    const ids = flow.path.map((hop) => hop[turn % hop.length]);
    const legs: Pt[][] = [];
    for (let i = 1; i < ids.length; i++) {
      const forward = this.links.get(`${ids[i - 1]}>${ids[i]}`);
      const reverse = this.links.get(`${ids[i]}>${ids[i - 1]}`);
      if (forward) legs.push(forward.pts);
      else if (reverse) legs.push([...reverse.pts].reverse());
      else return null;
    }
    return legs.length ? legs : null;
  }

  private spawn(flow: SceneFlow, turn: number) {
    const legs = this.legsFor(flow, turn);
    if (!legs || this.packets.length >= MAX_PACKETS) return;
    const node = el("g", `lab-packet is-${flow.kind}`, this.layers.packets);
    node.innerHTML = PACKET_ART[flow.kind];
    this.packets.push({ el: node, legs, lengths: legs.map(pathLength), leg: 0, at: 0, wait: 0, kind: flow.kind, flow, returning: false });
  }

  /** A still picture of the traffic, for a stage that is paused before anything has moved. */
  private layOutPackets() {
    if (this.packets.length) return;
    for (const { flow } of this.flows) {
      for (let turn = 0; turn < Math.max(...flow.path.map((hop) => hop.length)); turn++) {
        const legs = this.legsFor(flow, turn) ?? [];
        legs.forEach((_, leg) => {
          const before = this.packets.length;
          this.spawn(flow, turn);
          const p = this.packets[before];
          if (!p) return;
          p.leg = leg;
          p.at = p.lengths[leg] * 0.55;
          this.placePacket(p);
        });
      }
    }
  }

  private placePacket(p: Packet) {
    const [x, y] = pointAt(p.legs[p.leg], p.at);
    const edge = Math.min(p.at, p.lengths[p.leg] - p.at);
    p.el.setAttribute("transform", `translate(${n1(x)} ${n1(y)}) scale(${Math.min(1.25, this.k).toFixed(2)})`);
    p.el.setAttribute("opacity", String(Math.round(clamp(edge / 9, 0, 1) * 100) / 100));
  }

  private stepPackets(dt: number) {
    for (const entry of this.flows) {
      entry.due -= dt;
      if (entry.due <= 0) {
        this.spawn(entry.flow, entry.count++);
        entry.due += 1 / entry.flow.rate;
      }
    }
    this.packets = this.packets.filter((p) => {
      if (p.wait > 0) {
        p.wait -= dt;
        p.el.setAttribute("opacity", "0");
        return true;
      }
      p.at += SPEED[p.kind] * dt;
      if (p.at >= p.lengths[p.leg]) {
        const over = p.leg === p.legs.length - 1;
        if (!over) {
          p.leg++;
          p.at = 0;
          p.wait = 0.12;
          return true;
        }
        if (p.flow.dropped && !p.returning) this.refuse(pointAt(p.legs[p.leg], p.lengths[p.leg]));
        if (p.flow.back && !p.returning) {
          p.returning = true;
          p.kind = p.flow.back;
          p.legs = [...p.legs].reverse().map((leg) => [...leg].reverse());
          p.lengths = p.legs.map(pathLength);
          [p.leg, p.at, p.wait] = [0, 0, p.flow.kind === "slow" ? 0.6 : 0.22];
          p.el.setAttribute("class", `lab-packet is-${p.kind}`);
          p.el.innerHTML = PACKET_ART[p.kind];
          return true;
        }
        p.el.remove();
        return false;
      }
      this.placePacket(p);
      return true;
    });
  }

  private refuse([x, y]: Pt) {
    const mark = el("g", "lab-refused", this.layers.packets);
    mark.setAttribute("transform", `translate(${n1(x)} ${n1(y)})`);
    mark.innerHTML = '<path d="M-6-6 6 6M6-6-6 6"/>';
    mark.animate([{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 0 }], { duration: 700 }).onfinish = () => mark.remove();
  }

  /* ---------------------------------------------------------------- */
  /* Loop                                                              */
  /* ---------------------------------------------------------------- */

  private wake() {
    if (this.frameId || !this.busy()) return;
    this.last = performance.now();
    this.frameId = requestAnimationFrame(this.tick);
  }

  private busy(): boolean {
    if (!this.visible || document.hidden) return false;
    return !this.settled || !!this.camTween || (!this.paused && (this.flows.length > 0 || this.packets.length > 0));
  }

  private tick = (now: number) => {
    this.frameId = 0;
    const dt = clamp((now - this.last) / 1000, 0, 0.05);
    this.last = now;
    this.animate(now);
    if (!this.settled && now >= this.settleAt) this.finish();
    if (this.settled && !this.paused) this.stepPackets(dt);
    if (this.busy()) this.frameId = requestAnimationFrame(this.tick);
  };

  private animate(now: number) {
    let moved = false;
    for (const view of [...this.nodes.values()]) {
      const tw = view.tween;
      if (!tw || now < tw.start) continue;
      const t = clamp((now - tw.start) / tw.dur, 0, 1);
      const e = tw.ease(t);
      const { from, to } = tw;
      view.pose = { x: mix(from.x, to.x, e), y: mix(from.y, to.y, e), lift: mix(from.lift, to.lift, e), alpha: mix(from.alpha, to.alpha, e), load: mix(from.load, to.load, e), fill: mix(from.fill, to.fill, e) };
      if (t >= 1) {
        view.pose = { ...to };
        view.tween = null;
        if (tw.gone) {
          this.dropNode(view);
          continue;
        }
      }
      if (from.x !== to.x || from.y !== to.y) moved = true;
      if (from.load !== to.load || from.fill !== to.fill) this.renderNode(view);
      else this.place(view);
    }
    for (const [id, view] of [...this.links]) {
      const tw = view.tween;
      if (tw && now >= tw.start) {
        const t = clamp((now - tw.start) / tw.dur, 0, 1);
        view.draw = mix(tw.from, tw.to, tw.ease(t));
        if (t >= 1) {
          view.draw = tw.to;
          view.tween = null;
          if (tw.gone) {
            view.group.remove();
            this.links.delete(id);
            continue;
          }
        }
        this.traceLink(view);
      } else if (moved) this.traceLink(view);
    }
    const cam = this.camTween;
    if (cam && now >= cam.start) {
      const t = clamp((now - cam.start) / cam.dur, 0, 1);
      const e = cam.ease(t);
      const { from, to } = cam;
      if (t >= 1) {
        this.camTween = null;
        this.setCam({ x: to.x, y: to.y, w: to.w, h: to.h }, to.k);
      } else {
        this.setCam({ x: mix(from.x, to.x, e), y: mix(from.y, to.y, e), w: mix(from.w, to.w, e), h: mix(from.h, to.h, e) }, mix(from.k, to.k, e));
      }
    }
  }

  /** Jumps every running animation to its end and lets traffic flow. */
  private finish() {
    if (this.settled) return;
    this.animate(Number.MAX_SAFE_INTEGER);
    for (const view of this.links.values()) this.traceLink(view);
    this.settled = true;
    this.flows = (this.scene?.flows ?? []).map((flow, i) => ({ flow, due: 0.1 + i * 0.35, count: 0 }));
    if (this.paused) this.layOutPackets();
  }
}
