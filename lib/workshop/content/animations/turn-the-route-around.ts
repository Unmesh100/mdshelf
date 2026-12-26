import { parseInts, type Animation, type ArrayView, type Frame, type GraphView, type Mark } from "../../anim";

/** The stop numbers, from the depot outward. The chain is built from them: each node points at the next. */
type Input = number[];

const MAX_STOPS = 9;

/** Fixed places for the nodes, left to right in the order they were first linked. They never move: only the arrows change. */
function placeX(n: number): number[] {
  return Array.from({ length: n }, (_, k) => (n === 1 ? 50 : Math.round((4 + (92 * k) / (n - 1)) * 10) / 10));
}

function picture(stops: number[], next: (number | null)[], nodeMarks: Record<string, Mark>, edgeMarks: Record<string, Mark>): GraphView {
  const x = placeX(stops.length);
  return {
    nodes: stops.map((v, k) => ({ id: `n${k}`, x: x[k], y: 34, label: String(v) })),
    edges: next.flatMap((to, k) => (to === null ? [] : [{ from: `n${k}`, to: `n${to}` }])),
    directed: true,
    nodeMarks: { ...nodeMarks },
    edgeMarks: { ...edgeMarks },
  };
}

/** The nodes where they sit in memory, with the names of the references that point at them. */
function memory(stops: number[], named: Record<string, number | null>): ArrayView {
  const pointers: Record<string, number> = {};
  for (const [name, at] of Object.entries(named)) if (at !== null) pointers[name] = at;
  return { name: "nodes in memory (references above)", values: [...stops], pointers };
}

/** Read the chain from a node by following next, as values. */
function readChain(stops: number[], next: (number | null)[], from: number | null): string {
  const out: number[] = [];
  for (let at = from; at !== null && out.length <= stops.length; at = next[at]) out.push(stops[at]);
  return out.length ? out.join(" → ") : "empty";
}

/** Edges inside the finished (reversed) part, marked done. */
function finishedEdges(next: (number | null)[], finished: Set<number>): Record<string, Mark> {
  const marks: Record<string, Mark> = {};
  for (const k of finished) if (next[k] !== null) marks[`n${k}>n${next[k]}`] = "done";
  return marks;
}

export const animation: Animation<Input> = {
  id: "turn-the-route-around",
  title: "Turn a bus route around in place",
  pattern: "09-linked-lists",
  summary: "A bus route is stored as a chain of stops from the depot outward, each stop pointing to the next. For the return run, reverse the chain by changing the arrows, without copying any stop.",
  presets: [
    { label: "Six stops", input: [4, 9, 2, 7, 5, 8] },
    { label: "A stop visited twice", input: [3, 6, 3, 1] },
    { label: "Two stops", input: [12, 30] },
    { label: "A single stop", input: [6] },
  ],
  inputHint: "stop numbers from the depot outward, e.g. 4, 9, 2, 7",
  dry: (stops) => {
    type Node = { value: number; next: Node | null };
    let head: Node | null = null;
    for (const value of [...stops].reverse()) head = { value, next: head };
    return { head };
  },
  parse(text) {
    const stops = parseInts(text, "stop numbers");
    if (stops.length === 0) throw new Error("Give at least one stop number.");
    if (stops.length > MAX_STOPS) throw new Error(`Use at most ${MAX_STOPS} stops, so the chain fits on screen.`);
    if (stops.some((s) => s < 0 || s > 99)) throw new Error("Stop numbers must be between 0 and 99.");
    return stops;
  },
  format: (stops) => stops.join(", "),
  random(r) {
    return r.ints(r.int(1, MAX_STOPS), 1, 40);
  },
  approaches: [
    {
      label: "Brute force",
      cost: "O(n²) time, O(1) space",
      code: [
        "front = none, back = none",
        "while head is not none:",
        "  prev = none, last = head",
        "  while last.next is not none:",
        "    prev = last, last = last.next",
        "  if prev is none: head = none",
        "  else: prev.next = none",
        "  if front is none: front = last",
        "  else: back.next = last",
        "  back = last",
        "return front",
      ],
      *run(stops) {
        const n = stops.length;
        const next: (number | null)[] = stops.map((_, k) => (k + 1 < n ? k + 1 : null));
        const moved = new Set<number>();
        let head: number | null = 0;
        let front: number | null = null;
        let back: number | null = null;
        let visits = 0;
        const v = (k: number | null) => (k === null ? "none" : stops[k]);
        const shot = (line: number, note: string, prev: number | null, last: number | null, fresh?: string): Frame => {
          const nodeMarks: Record<string, Mark> = {};
          for (const k of moved) nodeMarks[`n${k}`] = "done";
          if (prev !== null) nodeMarks[`n${prev}`] = "compare";
          if (last !== null && !moved.has(last)) nodeMarks[`n${last}`] = "active";
          const edgeMarks = finishedEdges(next, moved);
          if (fresh) edgeMarks[fresh] = "active";
          return {
            line,
            note,
            vars: { head: v(head), prev: v(prev), last: v(last), front: v(front), visits },
            arrays: [memory(stops, { head, prev, last, front, back })],
            graph: picture(stops, next, nodeMarks, edgeMarks),
          };
        };
        yield shot(1, "Each arrow is a node’s next reference. Start an empty reversed route: front and back point at nothing yet.", null, null);
        while (head !== null) {
          let prev: number | null = null;
          let last: number = head;
          visits++;
          yield shot(
            3,
            front === null
              ? `Walk from the head (${stops[head]}) to find the last stop; a chain has no shortcut to its end.`
              : `Back to the head (${stops[head]}) to walk again: nothing remembers where the old route now ends.`,
            prev,
            last,
          );
          while (next[last] !== null) {
            prev = last;
            last = next[last] as number;
            visits++;
            yield shot(5, `Follow ${stops[prev]}'s arrow to ${stops[last]}${next[last] === null ? ": no arrow leaves it, so it is the last stop." : "."}`, prev, last);
          }
          if (prev === null) {
            head = null;
            yield shot(6, `${stops[last]} was the only stop left, so the old route is now empty.`, prev, last);
          } else {
            next[prev] = null;
            yield shot(7, `Unhook ${stops[last]}: ${stops[prev]}'s arrow now points at nothing, so ${stops[prev]} is the new end of the old route.`, prev, last);
          }
          if (front === null) {
            front = last;
            moved.add(last);
            back = last;
            yield shot(8, `${stops[last]} starts the reversed route. Every later pass must walk the whole old route again to find its end.`, null, last);
          } else {
            next[back as number] = last;
            const fresh = `n${back}>n${last}`;
            moved.add(last);
            const was = back as number;
            back = last;
            yield shot(9, `Hang ${stops[last]} after ${stops[was]} at the back of the reversed route; back moves to ${stops[last]}.`, null, last, fresh);
          }
        }
        const all: Record<string, Mark> = Object.fromEntries(stops.map((_, k) => [`n${k}`, "found" as Mark]));
        const route = readChain(stops, next, front);
        yield {
          line: 11,
          note: `The route now runs ${route}. That took ${visits} node visits, because each pass walked to the end again.`,
          vars: { head: "none", front: v(front), visits },
          arrays: [memory(stops, { front, back })],
          graph: picture(stops, next, all, finishedEdges(next, moved)),
          result: route,
        };
      },
    },
    {
      label: "Turn each arrow",
      cost: "O(n) time, O(1) space",
      code: [
        "before = none",
        "while head is not none:",
        "  after = head.next",
        "  head.next = before",
        "  before = head; head = after",
        "return before",
      ],
      *run(stops) {
        const n = stops.length;
        const next: (number | null)[] = stops.map((_, k) => (k + 1 < n ? k + 1 : null));
        const finished = new Set<number>();
        let before: number | null = null;
        let head: number | null = 0;
        let after: number | null = null;
        let visits = 0;
        const v = (k: number | null) => (k === null ? "none" : stops[k]);
        const shot = (line: number, note: string, turned?: string): Frame => {
          const nodeMarks: Record<string, Mark> = {};
          for (const k of finished) nodeMarks[`n${k}`] = "done";
          if (after !== null) nodeMarks[`n${after}`] = "compare";
          if (head !== null) nodeMarks[`n${head}`] = "active";
          const edgeMarks = finishedEdges(next, finished);
          if (turned) edgeMarks[turned] = "active";
          return {
            line,
            note,
            vars: { before: v(before), head: v(head), after: v(after), visits },
            arrays: [memory(stops, { before, head, after })],
            graph: picture(stops, next, nodeMarks, edgeMarks),
          };
        };
        yield shot(1, "Each arrow is a node’s next reference. before = none: the finished, reversed part starts empty, and head is on the first stop.");
        while (head !== null) {
          after = next[head];
          visits++;
          yield shot(
            3,
            after === null
              ? `Save after = none: ${stops[head]} is the last stop, nothing follows it.`
              : `Save after = ${stops[after]} first: once ${stops[head]}'s arrow turns, after is the only way to reach the rest of the route.`,
          );
          next[head] = before;
          finished.add(head);
          yield shot(
            4,
            before === null
              ? `Point ${stops[head]}'s arrow at nothing: it will be the last stop of the reversed route.`
              : `Turn ${stops[head]}'s arrow back to ${stops[before]}, the front of the finished part.`,
            before === null ? undefined : `n${head}>n${before}`,
          );
          const was = head;
          before = head;
          head = after;
          after = null;
          yield shot(
            5,
            head === null
              ? `${stops[was]} is the new front, and head has run off the end: every arrow has been turned once.`
              : `${stops[was]} becomes the front of the finished part; head steps on to the saved ${stops[head]}.`,
          );
        }
        const all: Record<string, Mark> = Object.fromEntries(stops.map((_, k) => [`n${k}`, "found" as Mark]));
        const route = readChain(stops, next, before);
        yield {
          line: 6,
          note: `The route now runs ${route}, after ${visits} node visits: one per stop, using only three references.`,
          vars: { before: v(before), head: "none", after: "none", visits },
          arrays: [memory(stops, { before })],
          graph: picture(stops, next, all, finishedEdges(next, finished)),
          result: route,
        };
      },
    },
  ],
};
