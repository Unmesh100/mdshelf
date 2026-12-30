"use client";

import { addEdge, ReactFlowProvider, useEdgesState, useNodesState, useReactFlow, type OnConnect } from "@xyflow/react";
import "@xyflow/react/dist/base.css";
import { Eye, EyeOff, LayoutGrid, ScrollText, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { answerOf, loadDesign, makeEdge, makeNode, saveDesign, type PartNode, type WireEdge } from "@/lib/board/design";
import type { PartId } from "@/lib/board/parts";
import type { Puzzle } from "@/lib/board/puzzles";
import type { Reading } from "@/lib/reading";
import { cn } from "@/lib/utils";
import { Brief } from "./Brief";
import { Canvas } from "./Canvas";
import { Palette } from "./Palette";
import "./board.css";

type Panel = "brief" | "parts" | null;

const BUTTON = "inline-flex h-10 items-center gap-2 rounded-[2px] bg-bg px-3.5 text-[0.9375rem] font-semibold shadow-[inset_0_0_0_1px_var(--line-strong)] transition-colors hover:bg-sunken disabled:pointer-events-none disabled:opacity-45 max-sm:px-3";

type BoardProps = { id: string; puzzle?: Puzzle; reading: Reading[] };

export function Board(props: BoardProps) {
  return (
    <ReactFlowProvider>
      <Workspace key={props.id} {...props} />
    </ReactFlowProvider>
  );
}

function Workspace({ id, puzzle, reading }: BoardProps) {
  const [nodes, setNodes, onNodesChange] = useNodesState<PartNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<WireEdge>([]);
  const [ready, setReady] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [said, setSaid] = useState("");
  const stage = useRef<HTMLDivElement>(null);
  const { screenToFlowPosition } = useReactFlow();
  const answer = useMemo(() => (puzzle ? answerOf(puzzle) : null), [puzzle]);

  useEffect(() => {
    const saved = loadDesign(id);
    setNodes(saved.nodes);
    setEdges(saved.edges);
    setReady(true);
  }, [id, setNodes, setEdges]);

  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => saveDesign(id, { nodes, edges }), 250);
    return () => clearTimeout(timer);
  }, [ready, id, nodes, edges]);

  useEffect(() => {
    if (!panel) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setPanel(null);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [panel]);

  const place = useCallback(
    (part: PartId, position: { x: number; y: number }) => {
      const node = makeNode(part, position);
      setNodes((all) => [...all, node]);
      setSaid(`${node.data.label} added`);
    },
    [setNodes],
  );

  /** Near the middle of what is visible, stepping aside so that new parts do not cover each other. */
  const addToMiddle = (part: PartId) => {
    const box = stage.current!.getBoundingClientRect();
    const step = (nodes.length % 6) - 2.5;
    const middle = screenToFlowPosition({ x: box.left + box.width / 2, y: box.top + box.height / 2 });
    place(part, { x: middle.x - 75 + step * 34, y: middle.y - 24 + step * 58 });
    setPanel(null);
  };

  const onConnect: OnConnect = useCallback((ends) => setEdges((all) => addEdge(makeEdge(ends), all)), [setEdges]);

  const clear = () => {
    if (!window.confirm("Remove everything from this board?")) return;
    setNodes([]);
    setEdges([]);
    setSaid("Board cleared");
  };

  return (
    <div className="board grid lg:grid-cols-[21rem_minmax(0,1fr)_17rem]" data-lenis-prevent>
      <Drawer open={panel === "brief"} onClose={() => setPanel(null)} title="Brief" side="left">
        <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-8 lg:pr-6">
          <Link href="/board/" className="link mb-6 inline-block text-fg-muted">
            All puzzles
          </Link>
          <Brief puzzle={puzzle} reading={reading} revealed={revealed} />
        </div>
      </Drawer>

      <div ref={stage} className="relative min-h-0 min-w-0">
        {ready && (
          <Canvas
            key={revealed ? "answer" : "mine"}
            design={revealed && answer ? answer : { nodes, edges }}
            readOnly={revealed}
            fit={revealed || nodes.length > 0}
            onNodesChange={revealed ? undefined : onNodesChange}
            onEdgesChange={revealed ? undefined : onEdgesChange}
            onConnect={revealed ? undefined : onConnect}
            onDropPart={revealed ? undefined : place}
          />
        )}

        {ready && !revealed && !nodes.length && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center p-8 text-center">
            <p className="max-w-xs text-lg text-fg-muted">
              Start with the client, then follow the request.
            </p>
          </div>
        )}

        <div className="absolute inset-x-3 top-3 flex flex-wrap items-center gap-2">
          <button type="button" className={cn(BUTTON, "lg:hidden")} onClick={() => setPanel("brief")}>
            <ScrollText size={14} strokeWidth={1.75} /> Brief
          </button>
          <button type="button" className={cn(BUTTON, "lg:hidden")} onClick={() => setPanel("parts")} disabled={revealed}>
            <LayoutGrid size={14} strokeWidth={1.75} /> Parts
          </button>
          <span className="ml-auto flex gap-2">
            {puzzle && (
              <button type="button" className={BUTTON} onClick={() => setRevealed((r) => !r)} aria-pressed={revealed}>
                {revealed ? <EyeOff size={14} strokeWidth={1.75} /> : <Eye size={14} strokeWidth={1.75} />}
                <span>
                  {revealed ? "Hide" : "Reveal"}
                  <span className="max-sm:sr-only"> answer</span>
                </span>
              </button>
            )}
            <button type="button" className={BUTTON} onClick={clear} disabled={revealed || !nodes.length} aria-label="Clear the board">
              <Trash2 size={14} strokeWidth={1.75} />
              <span className="max-sm:hidden">Clear</span>
            </button>
          </span>
        </div>
        <p className="sr-only" role="status">
          {said}
        </p>
      </div>

      <Drawer open={panel === "parts"} onClose={() => setPanel(null)} title="Components" side="right">
        <Palette onAdd={addToMiddle} disabled={revealed} />
      </Drawer>
    </div>
  );
}

/** A side column on wide screens, and a sheet that slides up from the bottom on small ones. */
function Drawer({ open, onClose, title, side, children }: { open: boolean; onClose: () => void; title: string; side: "left" | "right"; children: ReactNode }) {
  return (
    <>
      {open && <button type="button" className="fixed inset-0 z-[55] bg-black/50 lg:hidden" onClick={onClose} aria-label={`Close ${title.toLowerCase()}`} />}
      <aside className={cn("board-drawer", side === "left" ? "lg:border-r" : "lg:border-l")} data-open={open || undefined} aria-label={title}>
        <div className="flex items-center justify-between border-b border-line py-2 pl-5 pr-3 lg:hidden">
          <p className="head text-lg">{title}</p>
          <button type="button" onClick={onClose} aria-label={`Close ${title.toLowerCase()}`} className="icon-btn">
            <X size={18} strokeWidth={1.5} />
          </button>
        </div>
        {children}
      </aside>
    </>
  );
}
