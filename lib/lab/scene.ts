import type { LinkStyle, PacketKind, Scene, SceneFlow, SceneLink, SceneNode, SceneNote } from "./types";

/**
 * A small language for diagrams.
 *
 * Links   "app > db"            arrow          "app <> db"   both ways
 *         "app ~> replica"      dashed         "a <~> b"     dashed, both ways
 *         "app -- db"           no arrowheads  "app x> db"   blocked
 *         "app .. db"           inactive
 *         "lb > a,b,c"          fan-out        "app > db | 20 ms"  label
 *         "app > db @y"         leave along y and turn once (also @x, @z, @s)
 *
 * Flows   "req: users > lb > a|b > db"      a|b alternate
 *         "req+res 1.5: users > app"        returns as a response, 1.5 per second
 *         "req: users > app !"              refused at the last hop
 */

const LINK = /^([\w-]+)\s*(<~>|<>|~>|x>|--|\.\.|>)\s*([\w,-]+)\s*(?:\|\s*(.+?))?\s*(?:@([xyzs]))?$/;

const OPS: Record<string, { style: LinkStyle; heads: SceneLink["heads"] }> = {
  ">": { style: "solid", heads: "to" },
  "<>": { style: "solid", heads: "both" },
  "~>": { style: "dashed", heads: "to" },
  "<~>": { style: "dashed", heads: "both" },
  "--": { style: "solid", heads: "none" },
  "..": { style: "off", heads: "none" },
  "x>": { style: "blocked", heads: "to" },
};

export function parseLink(source: string): SceneLink[] {
  const m = LINK.exec(source.trim());
  if (!m) throw new Error(`Cannot read link "${source}"`);
  const [, from, op, targets, label, route] = m;
  return targets.split(",").map((to) => ({
    id: `${from}>${to}`,
    from,
    to,
    ...OPS[op],
    ...(label ? { label } : {}),
    ...(route ? { route: route as SceneLink["route"] } : {}),
  }));
}

const KINDS = "req|res|write|event|slow|bad|ping";
const FLOW = new RegExp(`^(${KINDS})(?:\\+(${KINDS}))?(?:\\s+([\\d.]+))?\\s*:\\s*(.+?)\\s*(!)?$`);

export function parseFlow(source: string): SceneFlow {
  const m = FLOW.exec(source.trim());
  if (!m) throw new Error(`Cannot read flow "${source}"`);
  const [, kind, back, rate, path, dropped] = m;
  return {
    kind: kind as PacketKind,
    ...(back ? { back: back as PacketKind } : {}),
    rate: rate ? Number(rate) : 0.8,
    path: path.split(">").map((hop) => hop.trim().split("|").map((id) => id.trim())),
    ...(dropped ? { dropped: true } : {}),
  };
}

type SceneSource = { nodes: Record<string, SceneNode>; links?: string[]; flows?: string[]; note?: SceneNote };

export function scene({ nodes, links = [], flows = [], note }: SceneSource): Scene {
  return { nodes, links: links.flatMap(parseLink), flows: flows.map(parseFlow), ...(note ? { note } : {}) };
}

type ScenePatch = {
  /** Merged into existing nodes; unknown ids are added; null removes a node and its links. */
  nodes?: Record<string, Partial<SceneNode> | null>;
  /** Added, or replacing the link between the same two nodes. */
  links?: string[];
  /** "from > to" pairs to remove. */
  unlink?: string[];
  /** Replaces all flows when given. */
  flows?: string[];
  /** Replaces the note when given; null removes it. Notes are not inherited. */
  note?: SceneNote | null;
};

/** The next scene, written as what changed from the previous one. */
export function vary(base: Scene, patch: ScenePatch): Scene {
  const nodes: Record<string, SceneNode> = { ...base.nodes };
  for (const [id, change] of Object.entries(patch.nodes ?? {})) {
    if (change === null) delete nodes[id];
    else nodes[id] = { ...nodes[id], ...change } as SceneNode;
  }
  const added = (patch.links ?? []).flatMap(parseLink);
  const gone = new Set((patch.unlink ?? []).flatMap(parseLink).map((l) => l.id));
  const samePair = (a: SceneLink, b: SceneLink) => a.id === b.id || (a.from === b.to && a.to === b.from);
  const links = [
    ...base.links.filter((l) => nodes[l.from] && nodes[l.to] && !gone.has(l.id) && !added.some((a) => samePair(a, l))),
    ...added,
  ];
  const usable = (f: SceneFlow) => f.path.every((hop) => hop.every((id) => nodes[id]));
  const flows = patch.flows ? patch.flows.map(parseFlow) : base.flows.filter(usable);
  return { nodes, links, flows, ...(patch.note ? { note: patch.note } : {}) };
}

/** Cell position of a point on a ring, in degrees clockwise from the top of the screen. */
export function ringAt(center: [number, number], radius: number, deg: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  const right = Math.sin(a) * Math.SQRT1_2 * radius;
  const up = Math.cos(a) * Math.SQRT1_2 * radius;
  return [center[0] + right - up, center[1] - right - up];
}
