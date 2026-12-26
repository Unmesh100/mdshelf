/**
 * Animated algorithms. Each animation runs one or two approaches (a brute
 * force and a better one) as generator functions that yield frames. A frame is
 * plain data: which pseudocode line is running, a one-sentence note, the
 * variables, and the structures to draw. The player renders any frame, so a
 * new animation needs no drawing code of its own.
 */

import type { Rng } from "./rng";

/** How a cell, node or edge is highlighted. */
export type Mark = "active" | "compare" | "window" | "found" | "done" | "dim";

export type Cell = number | string | null;

/** A row of cells with named pointers, such as a list with indices lo and hi. */
export type ArrayView = {
  name: string;
  values: Cell[];
  /** Pointer name → index. Several pointers may share an index. */
  pointers?: Record<string, number>;
  /** An inclusive range [from, to] drawn as a band, such as a sliding window. */
  range?: [number, number] | null;
  /** Index → mark. */
  marks?: Record<number, Mark>;
};

/** A table of cells, such as a dynamic-programming table or a map. */
export type GridView = {
  name: string;
  values: Cell[][];
  rowLabels?: string[];
  colLabels?: string[];
  /** "row,col" → mark. */
  marks?: Record<string, Mark>;
};

/** Nodes placed on a 100 × 60 canvas, with edges between them. */
export type GraphView = {
  nodes: { id: string; x: number; y: number; label?: string }[];
  edges: { from: string; to: string; label?: string }[];
  directed?: boolean;
  nodeMarks?: Record<string, Mark>;
  /** "from>to" → mark. For undirected graphs either order matches. */
  edgeMarks?: Record<string, Mark>;
};

/** A stack, queue, heap or set shown as a row of items. */
export type ListView = { name: string; kind: "stack" | "queue" | "heap" | "set" | "list"; items: Cell[]; marks?: Record<number, Mark> };

export type Frame = {
  /** 1-based line of the approach's pseudocode that is running. */
  line: number;
  /** What is happening, in one short sentence. */
  note: string;
  /** Shown beside the code. Undefined shows as a dash. */
  vars?: Record<string, Cell | boolean | undefined>;
  arrays?: ArrayView[];
  grid?: GridView;
  graph?: GraphView;
  lists?: ListView[];
  /**
   * Set on the last frame only: the answer, as text. Every approach must give
   * the same text for the same input, so describe values rather than indices
   * when several answers could be right.
   */
  result?: string;
};

export type Approach<I> = {
  /** "Brute force", "Two indices", … */
  label: string;
  /** Its cost, such as "O(n²) time, O(1) space". */
  cost: string;
  /** Pseudocode, one line per entry. Indent with two spaces. */
  code: string[];
  run: (input: I) => Generator<Frame, void, void>;
};

export type Animation<I = unknown> = {
  id: string;
  title: string;
  /** Problem Patterns chapter slug, such as "01-two-indices". */
  pattern: string;
  /** The task, in one or two plain sentences. */
  summary: string;
  /** Ready-made inputs to pick from. The first is shown first. */
  presets: { label: string; input: I }[];
  /** How a learner types their own input, e.g. "prices; target". */
  inputHint: string;
  /** Turn typed text into an input, or throw an Error saying what is wrong. Keep inputs small. */
  parse: (text: string) => I;
  /** The input as the text parse() accepts, to fill the box. */
  format: (input: I) => string;
  /**
   * A random small input, for the "Random" button and for checking that every
   * approach gives the same result. Use only the generator passed in.
   */
  random: (r: Rng) => I;
  /** One approach, or [brute force, better]. */
  approaches: Approach<I>[];
  /**
   * The input as the named values a learner's own code is dry-run with, when it is not
   * already an object of named values, or when its parts are better as nodes with fields
   * (`head.next`, `node.left`, `b.end`). Names match the pseudocode's.
   */
  dry?: (input: I) => Record<string, unknown>;
};

/** Run an approach to completion, capped so a bad input cannot hang the page. */
export function collect<I>(approach: Approach<I>, input: I, cap = 4000): { frames: Frame[]; capped: boolean } {
  const frames: Frame[] = [];
  for (const f of approach.run(input)) {
    frames.push(f);
    if (frames.length >= cap) return { frames, capped: true };
  }
  return { frames, capped: false };
}

/** Helpers for writing animations. */
export const parseInts = (text: string, name = "numbers"): number[] => {
  const parts = text.split(/[\s,]+/).filter(Boolean);
  const xs = parts.map(Number);
  if (xs.some((x) => !Number.isInteger(x))) throw new Error(`Write the ${name} as whole numbers separated by commas.`);
  return xs;
};
