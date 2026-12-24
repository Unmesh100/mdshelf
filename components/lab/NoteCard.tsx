import type { SceneNote } from "@/lib/lab/types";
import { cn } from "@/lib/utils";

/* The stage reserves room for the card before it is drawn, so rows have fixed heights. */
const WIDTH = 236;
const HEAD = 38;
const ROW = 22;
export const noteBox = (note: SceneNote) => ({ w: WIDTH, h: HEAD + note.rows.length * ROW + 12 });

const BAR = { plain: "bg-fg-subtle", good: "bg-[var(--lab-good)]", warn: "bg-[var(--lab-warn)]", bad: "bg-[var(--lab-bad)]" };

/** The small card docked in a corner of the stage (or set into the text on small screens). */
export function NoteCard({ note, className, docked }: { note: SceneNote; className?: string; docked?: boolean }) {
  return (
    <div className={cn("lab-tones rounded-lg border border-line-strong bg-surface pb-3 font-mono text-[0.7rem]", docked && "shadow-[0_14px_30px_-18px_rgb(30_20_8/0.45)]", className)} style={docked ? { width: WIDTH } : undefined}>
      <p className="mx-3 mb-1 truncate border-b border-line font-semibold leading-[32px] text-fg">{note.title}</p>
      {note.rows.map((row, i) => {
        if (typeof row === "string") {
          return (
            <p key={i} className="truncate px-3 leading-[22px] text-fg-muted">
              {row}
            </p>
          );
        }
        if (Array.isArray(row)) {
          return (
            <p key={i} className="flex justify-between gap-3 px-3 leading-[22px] text-fg-muted">
              <span className="truncate">{row[0]}</span>
              <span className="shrink-0 text-fg">{row[1]}</span>
            </p>
          );
        }
        return (
          <p key={i} className="flex items-center gap-2 px-3 leading-[22px] text-fg-muted">
            <span className="w-[5.5rem] shrink-0 truncate">{row.label}</span>
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-sunken">
              <span className={cn("block h-full rounded-full", BAR[row.tone ?? "plain"])} style={{ width: `${Math.min(100, Math.max(0, row.value))}%` }} />
            </span>
            <span className="shrink-0 text-right text-fg">{row.text ?? `${row.value}%`}</span>
          </p>
        );
      })}
    </div>
  );
}
