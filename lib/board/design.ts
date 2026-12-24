import { MarkerType, type Edge, type Node } from "@xyflow/react";
import { getPart, type PartId } from "./parts";
import type { Puzzle } from "./puzzles";

export type PartNode = Node<{ part: PartId; label: string }, "part">;
export type WireEdge = Edge<{ label: string }, "wire">;
export type Design = { nodes: PartNode[]; edges: WireEdge[] };
type Side = "t" | "r" | "b" | "l";

const COLUMN = 250;
const ROW = 150;

/** crypto.randomUUID needs a secure page, which a phone on the same Wi-Fi does not have. */
export const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export const makeNode = (part: PartId, position: { x: number; y: number }, id = newId(), label = getPart(part)!.name): PartNode => ({
  id,
  type: "part",
  position,
  data: { part, label },
});

export const makeEdge = (
  ends: { source: string; target: string; sourceHandle?: string | null; targetHandle?: string | null },
  label = "",
  id = newId(),
): WireEdge => ({
  ...ends,
  id,
  type: "wire",
  data: { label },
  markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16, color: "var(--fg-subtle)" },
});

export function answerOf(puzzle: Puzzle): Design {
  const { nodes, edges } = puzzle.answer;
  const at = new Map(nodes.map((n) => [n.id, n]));
  return {
    nodes: nodes.map((n) => makeNode(n.part, { x: n.x * COLUMN, y: n.y * ROW }, n.id, n.label)),
    edges: edges.map((e) => {
      const from = at.get(e.from)!;
      const to = at.get(e.to)!;
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const [sourceHandle, targetHandle]: [Side, Side] = Math.abs(dx) >= 0.5 ? (dx > 0 ? ["r", "l"] : ["l", "r"]) : dy > 0 ? ["b", "t"] : ["t", "b"];
      return makeEdge({ source: e.from, target: e.to, sourceHandle, targetHandle }, e.label, `${e.from}-${e.to}`);
    }),
  };
}

const keyFor = (id: string) => `board:${id}`;

type Saved = {
  nodes: { id: string; part: string; label: string; x: number; y: number }[];
  edges: { id: string; source: string; target: string; sourceHandle?: string | null; targetHandle?: string | null; label: string }[];
};

export function loadDesign(id: string): Design {
  try {
    const saved = JSON.parse(localStorage.getItem(keyFor(id)) ?? "null") as Saved | null;
    if (!saved) return { nodes: [], edges: [] };
    const nodes = saved.nodes
      .filter((n) => getPart(n.part) && Number.isFinite(n.x) && Number.isFinite(n.y))
      .map((n) => makeNode(n.part as PartId, { x: n.x, y: n.y }, n.id, String(n.label)));
    const known = new Set(nodes.map((n) => n.id));
    const edges = saved.edges
      .filter((e) => known.has(e.source) && known.has(e.target))
      .map(({ id: edgeId, label, source, target, sourceHandle, targetHandle }) => makeEdge({ source, target, sourceHandle, targetHandle }, String(label), edgeId));
    return { nodes, edges };
  } catch {
    // Private browsing, or something else wrote to this key: start empty.
    return { nodes: [], edges: [] };
  }
}

export function saveDesign(id: string, { nodes, edges }: Design) {
  try {
    if (!nodes.length) return localStorage.removeItem(keyFor(id));
    const saved: Saved = {
      nodes: nodes.map((n) => ({ id: n.id, part: n.data.part, label: n.data.label, x: Math.round(n.position.x), y: Math.round(n.position.y) })),
      edges: edges.map((e) => ({ id: e.id, source: e.source, target: e.target, sourceHandle: e.sourceHandle, targetHandle: e.targetHandle, label: e.data?.label ?? "" })),
    };
    localStorage.setItem(keyFor(id), JSON.stringify(saved));
  } catch {
    // Storage is full or blocked. The design still works until the page is closed.
  }
}
