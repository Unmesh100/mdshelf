import type { Puzzle } from "@/lib/board/puzzles";
import { getPart } from "@/lib/board/parts";

const COLUMN = 220;
const ROW = 110;
const WIDTH = 150;
const HEIGHT = 50;

/** A still drawing of a puzzle's answer, without loading the canvas. */
export function BoardPreview({ puzzle }: { puzzle: Puzzle }) {
  const { nodes, edges } = puzzle.answer;
  const at = new Map(nodes.map((n) => [n.id, { x: n.x * COLUMN, y: n.y * ROW }]));
  const right = Math.max(...nodes.map((n) => n.x)) * COLUMN + WIDTH;
  const bottom = Math.max(...nodes.map((n) => n.y)) * ROW + HEIGHT;
  return (
    <svg
      viewBox={`-40 -40 ${right + 80} ${bottom + 80}`}
      className="block w-full rounded-lg border border-line-strong bg-surface"
      role="img"
      aria-label={`The answer to ${puzzle.title}, drawn as boxes and arrows`}
    >
      <defs>
        <pattern id="preview-dots" width="22" height="22" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="0.9" fill="var(--line-strong)" />
        </pattern>
        <marker id="preview-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M1 1l8 4-8 4z" fill="var(--fg-subtle)" />
        </marker>
      </defs>
      <rect x="-40" y="-40" width={right + 80} height={bottom + 80} fill="url(#preview-dots)" />
      {edges.map((e) => {
        const a = at.get(e.from)!;
        const b = at.get(e.to)!;
        const sideways = a.x !== b.x;
        const down = b.y > a.y;
        const [x1, y1] = sideways ? [a.x + WIDTH, a.y + HEIGHT / 2] : [a.x + WIDTH / 2, a.y + (down ? HEIGHT : 0)];
        const [x2, y2] = sideways ? [b.x - 3, b.y + HEIGHT / 2] : [b.x + WIDTH / 2, b.y + (down ? -3 : HEIGHT + 3)];
        const bend = sideways ? (x2 - x1) * 0.5 : 0;
        return (
          <path
            key={`${e.from}-${e.to}`}
            d={`M${x1} ${y1}C${x1 + bend} ${y1} ${x2 - bend} ${y2} ${x2} ${y2}`}
            fill="none"
            stroke="var(--fg-subtle)"
            strokeWidth="1.4"
            markerEnd="url(#preview-arrow)"
          />
        );
      })}
      {nodes.map((n) => {
        const { x, y } = at.get(n.id)!;
        return (
          <g key={n.id}>
            <rect x={x} y={y} width={WIDTH} height={HEIGHT} rx="8" fill="var(--bg)" stroke="var(--line-strong)" />
            <circle cx={x + 18} cy={y + HEIGHT / 2} r="4" fill="var(--accent)" />
            <text x={x + 34} y={y + HEIGHT / 2 + 5} fill="var(--fg)" fontSize="14">
              {n.label ?? getPart(n.part)!.name}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
