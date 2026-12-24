"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import { deleteSheet, newSheetId, upsertSheet, useMySheets, type MySheet } from "@/lib/workshop/my-sheets";
import { useWorkshop } from "@/lib/workshop/progress";
import { decodeSheet, encodeSheet, type ProblemSummary, type SheetSection } from "@/lib/workshop/sheet-codec";
import { cn } from "@/lib/utils";
import { Btn } from "./ui";

const DOT = { Easy: "bg-[#3f9a5b]", Medium: "bg-[#c8902e]", Hard: "bg-accent" } as const;

/** Solved count for a list of problem ids, with a bar. */
export function SheetProgress({ ids }: { ids: string[] }) {
  const p = useWorkshop().problems;
  const done = ids.filter((id) => p[id]?.solved).length;
  return (
    <span className="flex items-center gap-3">
      <span className="h-1 w-24 overflow-hidden rounded-full bg-sunken" aria-hidden>
        <span className="block h-full rounded-full bg-accent" style={{ width: `${(100 * done) / Math.max(1, ids.length)}%` }} />
      </span>
      <span className="label tabular-nums text-fg-subtle">
        {done} / {ids.length} solved
      </span>
    </span>
  );
}

/** The problems of a sheet, section by section, with each one's status. */
export function SheetList({ sections, summaries }: { sections: SheetSection[]; summaries: ProblemSummary[] }) {
  const p = useWorkshop().problems;
  const byId = useMemo(() => new Map(summaries.map((s) => [s.id, s])), [summaries]);
  return (
    <div className="space-y-10">
      {sections.map((sec) => {
        const rows = sec.problems.map((id) => byId.get(id)).filter((x): x is ProblemSummary => !!x);
        return (
          <section key={sec.title}>
            <div className="flex items-center justify-between gap-4">
              <h2 className="label text-fg-subtle">{sec.title}</h2>
              <SheetProgress ids={rows.map((r) => r.id)} />
            </div>
            <ol className="mt-3 divide-y divide-line border-y border-line">
              {rows.map((r) => {
                const state = p[r.id];
                return (
                  <li key={r.id}>
                    <Link href={`/workshop/problems/${r.id}/`} className="group flex items-center gap-4 py-3 hover:bg-surface sm:px-2">
                      <span
                        className={cn("grid size-5 shrink-0 place-items-center rounded-full border text-[0.65rem]", state?.solved ? "border-[#3f9a5b] bg-[#3f9a5b] text-white" : state ? "border-accent" : "border-line-strong")}
                        aria-label={state?.solved ? "Solved" : state ? "Tried" : "Not tried"}
                      >
                        {state?.solved ? "✓" : ""}
                      </span>
                      <span className="min-w-0 flex-1 group-hover:underline">{r.title}</span>
                      <span className="hidden text-[0.85rem] text-fg-subtle sm:block">{r.patternTitle}</span>
                      <span className="flex w-20 items-center justify-end gap-2 text-[0.85rem] text-fg-muted">
                        <span className={cn("size-2 rounded-full", DOT[r.difficulty])} aria-hidden />
                        {r.difficulty}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
    </div>
  );
}

/** Your own sheets: make, edit, share and delete. */
export function MySheets({ summaries }: { summaries: ProblemSummary[] }) {
  const mine = useMySheets();
  const [editing, setEditing] = useState<MySheet | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const share = async (s: MySheet) => {
    const url = `${location.origin}/workshop/sheets/shared/#${encodeSheet({ t: s.title, p: s.problems })}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(s.id);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      window.prompt("Copy this link:", url);
    }
  };

  if (editing) return <SheetEditor sheet={editing} summaries={summaries} onDone={() => setEditing(null)} />;

  return (
    <div>
      {mine.length === 0 ? (
        <p className="max-w-xl text-fg-muted">You have no sheets of your own yet. Make one from any problems you like, then share it as a link: the whole sheet travels in the link, so nothing is stored on a server.</p>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {mine.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-4 py-4">
              <Link href={`/workshop/sheets/shared/#${encodeSheet({ t: s.title, p: s.problems })}`} className="min-w-0 flex-1 text-lg font-medium hover:underline">
                {s.title}
              </Link>
              <SheetProgress ids={s.problems} />
              <div className="flex gap-1">
                <Btn size="sm" tone="quiet" onClick={() => setEditing(s)}>
                  Edit
                </Btn>
                <Btn size="sm" tone="quiet" onClick={() => share(s)}>
                  {copied === s.id ? "Link copied" : "Share"}
                </Btn>
                <Btn size="sm" tone="quiet" onClick={() => window.confirm(`Delete "${s.title}"?`) && deleteSheet(s.id)}>
                  Delete
                </Btn>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Btn tone="ink" className="mt-6" onClick={() => setEditing({ id: newSheetId(), title: "", problems: [], made: Date.now() })}>
        Make a sheet
      </Btn>
    </div>
  );
}

function SheetEditor({ sheet, summaries, onDone }: { sheet: MySheet; summaries: ProblemSummary[]; onDone: () => void }) {
  const [title, setTitle] = useState(sheet.title);
  const [chosen, setChosen] = useState<string[]>(sheet.problems);
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState("");
  const shown = summaries.filter((s) => (!level || s.difficulty === level) && (!query || `${s.title} ${s.patternTitle}`.toLowerCase().includes(query.toLowerCase())));
  const toggle = (id: string) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  return (
    <div className="max-w-3xl">
      <label className="block">
        <span className="label text-fg-subtle">Name</span>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="For example: windows and heaps before Friday" className="mt-2 w-full rounded-lg border border-line-strong bg-bg px-3 py-2 text-lg outline-none focus:border-fg" />
      </label>
      <div className="mt-6 flex flex-wrap gap-3">
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search problems" aria-label="Search problems" className="min-w-0 flex-1 rounded-lg border border-line-strong bg-bg px-3 py-2 outline-none focus:border-fg" />
        <select value={level} onChange={(e) => setLevel(e.target.value)} aria-label="Difficulty" className="rounded-lg border border-line-strong bg-bg px-3 py-2">
          <option value="">Any difficulty</option>
          <option>Easy</option>
          <option>Medium</option>
          <option>Hard</option>
        </select>
      </div>
      <p className="mt-4 text-[0.9rem] text-fg-subtle">{chosen.length} chosen. They keep the order you pick them in.</p>
      <ul className="mt-2 max-h-[26rem] divide-y divide-line overflow-y-auto border-y border-line">
        {shown.map((s) => (
          <li key={s.id}>
            <label className="flex cursor-pointer items-center gap-3 py-2.5 hover:bg-surface sm:px-2">
              <input type="checkbox" className="size-4 accent-[var(--accent)]" checked={chosen.includes(s.id)} onChange={() => toggle(s.id)} />
              <span className="min-w-0 flex-1">{s.title}</span>
              <span className="hidden text-[0.85rem] text-fg-subtle sm:block">{s.patternTitle}</span>
              <span className="w-16 text-right text-[0.85rem] text-fg-muted">{s.difficulty}</span>
            </label>
          </li>
        ))}
      </ul>
      <div className="mt-6 flex gap-3">
        <Btn
          tone="ink"
          disabled={!title.trim() || !chosen.length}
          onClick={() => {
            upsertSheet({ ...sheet, title: title.trim(), problems: chosen });
            onDone();
          }}
        >
          Save sheet
        </Btn>
        <Btn onClick={onDone}>Cancel</Btn>
      </div>
    </div>
  );
}

const subscribeHash = (fn: () => void) => {
  window.addEventListener("hashchange", fn);
  return () => window.removeEventListener("hashchange", fn);
};

/** A sheet opened from a link. */
export function SharedSheet({ summaries }: { summaries: ProblemSummary[] }) {
  const hash = useSyncExternalStore(subscribeHash, () => location.hash.slice(1), () => null);
  const mine = useMySheets();
  const [saved, setSaved] = useState(false);
  if (hash === null) return null;
  const sheet = decodeSheet(hash);
  if (!sheet) return <p className="text-lg text-fg-muted">This link does not hold a sheet. It may have been cut short when it was copied.</p>;
  const known = new Set(summaries.map((s) => s.id));
  const ids = sheet.p.filter((id) => known.has(id));
  const already = mine.some((s) => s.title === sheet.t && s.problems.join() === ids.join());
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="label text-fg-subtle">A shared sheet</p>
          <h1 className="display mt-3 text-[clamp(2.2rem,5vw,4rem)]">{sheet.t}</h1>
        </div>
        <Btn
          tone="ink"
          disabled={already || saved}
          onClick={() => {
            upsertSheet({ id: newSheetId(), title: sheet.t, problems: ids, made: Date.now() });
            setSaved(true);
          }}
        >
          {already || saved ? "In your sheets" : "Save to my sheets"}
        </Btn>
      </div>
      {ids.length < sheet.p.length && <p className="mt-4 text-[0.9rem] text-fg-subtle">{sheet.p.length - ids.length} problems in this link are not on this site, so they are left out.</p>}
      <div className="mt-10">
        <SheetList sections={[{ title: `${ids.length} problems`, problems: ids }]} summaries={summaries} />
      </div>
    </div>
  );
}
