"use client";

import { Gutter } from "@/components/Gutter";
import { useEffect, useRef, useState } from "react";
import { AskAI } from "@/components/workshop/AskAI";
import { CodeEditor } from "@/components/workshop/CodeEditor";
import { Btn, Inline, RuntimeBadge, Tabs, useModKey } from "@/components/workshop/ui";
import { ARENA_IDEAS, ARENA_STARTER, OWN, RIVALS } from "@/lib/bench/arena";
import { count } from "@/lib/format";
import { cn } from "@/lib/utils";
import { clearCode, loadCode, recordArena, saveCode, useWorkshop } from "@/lib/workshop/progress";
import { request, stop } from "@/lib/workshop/runner";
import { Garden, type Game } from "./Garden";

const GARDENS = 9;
const MINE = "arena:mine";
const SAVED = "arena:saved";
type Match = { rival: string; width: number; height: number; games: Game[] };

let program: Promise<string> | undefined;
const theGame = () =>
  (program ??= fetch("/bench/arena.py")
    .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
    .catch((e) => {
      program = undefined;
      throw e;
    }));

export function ArenaRoom() {
  const mod = useModKey();
  const [code, setCode] = useState(ARENA_STARTER);
  const [saved, setSaved] = useState<string | null>(null);
  const [left, setLeft] = useState<"rules" | "match" | "ideas" | "ai">("rules");
  const [rival, setRival] = useState(RIVALS[0].id);
  const [first, setFirst] = useState(1);
  const [busy, setBusy] = useState(false);
  const [match, setMatch] = useState<Match | null>(null);
  const [error, setError] = useState("");
  const [said, setSaid] = useState<string[]>([]);
  const [open, setOpen] = useState(0);
  const [ideas, setIdeas] = useState(1);
  const record = useWorkshop().arena;
  const turn = useRef(0);

  // Saved work lives in this browser; read it after hydration so the server-built page matches.
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- browser-only state, loaded once after hydration */
    setCode(loadCode(MINE) ?? ARENA_STARTER);
    setSaved(loadCode(SAVED));
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const edit = (t: string) => {
    setCode(t);
    saveCode(MINE, t);
  };
  const nameOf = (id: string) => (id === OWN ? "Your saved squirrel" : (RIVALS.find((r) => r.id === id)?.name ?? id));

  async function play(from = first) {
    if (busy) return;
    const mine = ++turn.current;
    setBusy(true);
    setError("");
    setSaid([]);
    const finish = (e?: string) => {
      if (mine !== turn.current) return;
      setBusy(false);
      if (e) setError(e);
    };
    let text: string;
    try {
      text = await theGame();
    } catch {
      return finish("Could not fetch the game. Check your connection and try again.");
    }
    const seeds = Array.from({ length: GARDENS }, (_, i) => from + i);
    const r = await request("python", { kind: "call", code: text, entry: "play", args: [code, rival === OWN ? { code: saved ?? "" } : rival, seeds] }, { timeoutMs: 60000 });
    if (mine !== turn.current) return;
    setSaid(r.stdout ?? []);
    const value = r.value as (Omit<Match, "rival"> & { error?: string }) | undefined;
    if (r.timedOut) return finish("Stopped after a minute. A turn should take a few milliseconds. Is there a loop that never ends?");
    if (!r.ok || !value) return finish(r.error ?? "The match failed.");
    if (value.error) return finish(value.error);
    const won = value.games.filter((g) => g.points[0] > g.points[1]).length;
    const lost = value.games.filter((g) => g.points[0] < g.points[1]).length;
    if (rival !== OWN) recordArena(rival, won > lost ? 1 : 0, won < lost ? 1 : 0, won === lost ? 1 : 0);
    setMatch({ ...value, rival });
    setOpen(0);
    setLeft("match");
    finish();
  }

  const onStop = () => {
    turn.current++;
    stop("python");
    setBusy(false);
  };
  const fresh = () => {
    const next = first + GARDENS;
    setFirst(next);
    play(next);
  };
  const keep = () => {
    if (saved !== null && !window.confirm("Replace the squirrel you saved before?")) return;
    saveCode(SAVED, code);
    setSaved(code);
  };

  const tally = match && {
    won: match.games.filter((g) => g.points[0] > g.points[1]).length,
    lost: match.games.filter((g) => g.points[0] < g.points[1]).length,
  };
  const next = RIVALS[RIVALS.findIndex((r) => r.id === match?.rival) + 1];

  return (
    <div className="relative grid border-b border-line lg:h-[calc(100dvh-var(--header-h)-3rem)] lg:grid-cols-[minmax(0,var(--left,50%))_minmax(0,1fr)]">
      <section aria-label="The game" className="flex min-h-0 min-w-0 flex-col border-line lg:border-r">
        <div className="border-b border-line px-5 sm:px-8">
          <Tabs
            label="About the game"
            value={left}
            onChange={setLeft}
            tabs={[
              { id: "rules", label: "Rules" },
              { id: "match", label: "Match" },
              { id: "ideas", label: "Ideas" },
              { id: "ai", label: "Ask AI" },
            ]}
          />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-8 sm:px-8">
          <h1 className={cn("display text-[clamp(1.875rem,2.8vw,2.5rem)]", left !== "rules" && "sr-only")}>The Nut Garden</h1>
          {left === "rules" && <Rules record={record} />}
          {left === "match" &&
            (match && tally ? (
              <>
                <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2" role="status">
                  <h2 className="head text-2xl">{tally.won > tally.lost ? "You won" : tally.won < tally.lost ? "You lost" : "A draw"}</h2>
                  <p className="tabular-nums text-fg-muted">
                    {count(tally.won, "garden")} won, {tally.lost} lost{match.games.length - tally.won - tally.lost ? `, ${match.games.length - tally.won - tally.lost} even` : ""}
                  </p>
                </div>
                <ul className="mt-4 grid grid-cols-5 gap-2 sm:grid-cols-9" aria-label="Gardens">
                  {match.games.map((g, i) => {
                    const how = g.points[0] > g.points[1] ? "Won" : g.points[0] < g.points[1] ? "Lost" : "Even";
                    return (
                      <li key={g.seed}>
                        <button type="button" aria-pressed={open === i} onClick={() => setOpen(i)} className={cn("w-full rounded-lg border px-1 py-1.5 text-center text-[0.875rem] tabular-nums", open === i ? "border-ink bg-surface" : "border-line hover:border-line-strong")}>
                          <span className={cn("block font-semibold", how === "Won" ? "text-good" : how === "Lost" ? "text-bad" : "text-fg-muted")}>{how}</span>
                          {g.points[0]}:{g.points[1]}
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <div className="mt-6">
                  <Garden key={match.games[open].seed + match.rival + match.games[open].points} game={match.games[open]} width={match.width} height={match.height} names={["Yours", nameOf(match.rival)]} />
                </div>
                {tally.won > tally.lost && match.rival !== OWN && (
                  <p className="mt-6 border-t border-line pt-5">
                    {next ? (
                      <>
                        Ready for more?{" "}
                        <button type="button" className="link" onClick={() => setRival(next.id)}>
                          Choose {next.name.replace("The", "the")}
                        </button>{" "}
                        as the next opponent.
                      </>
                    ) : (
                      "Nobody in the house is better than this one. Save your squirrel, and try to beat yourself."
                    )}
                  </p>
                )}
              </>
            ) : (
              <p className="text-fg-muted">Press Play. Your squirrel meets the other one in {GARDENS} gardens, and you can watch each of them here.</p>
            ))}
          {left === "ideas" && (
            <>
              <p className="text-fg-muted">From simple to clever. Try each one before you look at the next.</p>
              <ol className="mt-6 space-y-4">
                {ARENA_IDEAS.slice(0, ideas).map((d) => (
                  <li key={d.title} className="rounded-lg bg-surface p-4">
                    <h2 className="font-semibold">{d.title}</h2>
                    <p className="mt-1">
                      <Inline text={d.text} />
                    </p>
                  </li>
                ))}
              </ol>
              {ideas < ARENA_IDEAS.length && (
                <Btn className="mt-6" onClick={() => setIdeas((n) => n + 1)}>
                  Show the next idea
                </Btn>
              )}
            </>
          )}
          {left === "ai" && (
            <AskAI
              title="Ask AI about your squirrel"
              startOpen
              system={`You are a patient tutor helping a learner write a Python program that plays a small grid game. The rules: ${RULES.join(" ")} The program is a function move(state) that returns "up", "down", "left", "right" or "stay". Give small hints and ask what they observed in the replay before offering code, unless they ask for it. Keep replies short.`}
              context={() => `The learner's program:\n${code}\n\n${error ? `Last run failed: ${error}` : match && tally ? `Last match against ${nameOf(match.rival)}: ${tally.won} gardens won, ${tally.lost} lost, points ${match.games.map((g) => g.points.join(":")).join(", ")}.` : "No match played yet."}`}
              starter="Why does my squirrel lose, and what should I try?"
            />
          )}
        </div>
      </section>
      <Gutter axis="x" resizes="prev" name="--left" unit="%" initial={50} min={24} max={70} id="arena" label="Resize the game and the code" />

      <section aria-label="Your squirrel" className="flex min-h-0 min-w-0 flex-col border-t border-line lg:border-t-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-4 py-2.5 sm:px-5">
          <label className="flex min-w-0 items-center gap-2">
            <span className="text-fg-muted">Against</span>
            <select value={rival} onChange={(e) => setRival(e.target.value)} className="field h-9 min-w-0 px-2.5">
              {RIVALS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                  {record[r.id]?.won ? " (beaten)" : ""}
                </option>
              ))}
              {saved !== null && <option value={OWN}>Your saved squirrel</option>}
            </select>
          </label>
          <RuntimeBadge lang="python" />
          <div className="ml-auto flex items-center gap-2">
            <Btn
              size="sm"
              tone="quiet"
              disabled={busy}
              onClick={() => {
                if (!window.confirm("Replace your code with the starting code?")) return;
                clearCode(MINE);
                setCode(ARENA_STARTER);
              }}
            >
              Reset
            </Btn>
            {busy ? (
              <Btn size="sm" onClick={onStop}>
                Stop
              </Btn>
            ) : (
              <Btn size="sm" tone="ink" onClick={() => play()} title={`Play a match (${mod}+Enter)`}>
                Play
              </Btn>
            )}
          </div>
        </div>
        <CodeEditor className="min-h-[22rem] flex-1 overflow-hidden lg:min-h-0" value={code} onChange={edit} lang="python" onRun={() => play()} onSubmit={() => play()} label="Your squirrel's Python code" />
        <Gutter axis="y" resizes="next" name="--out" unit="px" initial={120} min={88} max={(total) => total - 180} id="arena-score" label="Resize the code and the score" />
        <div className="h-[var(--out,auto)] shrink-0 overflow-y-auto border-t border-line bg-bg px-4 py-3 sm:px-5" aria-live="polite">
          {error ? (
            <pre className="max-h-40 overflow-auto whitespace-pre-wrap font-mono text-[0.875rem] text-bad">{error}</pre>
          ) : busy ? (
            <p className="text-fg-muted">Playing {GARDENS} gardens…</p>
          ) : (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[0.9375rem]">
              <span className="text-fg-muted">
                Gardens {first} to {first + GARDENS - 1}
              </span>
              <button type="button" className="link" onClick={fresh}>
                Play in new gardens
              </button>
              <button type="button" className="link" onClick={keep}>
                Save this squirrel as an opponent
              </button>
            </div>
          )}
          {said.length > 0 && !busy && (
            <pre tabIndex={0} aria-label="What your program printed" className="mt-3 max-h-40 overflow-auto rounded bg-sunken p-3 font-mono text-[0.8125rem] leading-snug text-fg-muted">
              {said.slice(0, 200).join("\n")}
              {said.length > 200 ? `\n… ${said.length - 200} more lines` : ""}
            </pre>
          )}
        </div>
      </section>
    </div>
  );
}

const RULES = [
  "Both squirrels move at the same time, one square up, down, left or right, or they stay. Hedges and the edge stop them.",
  "Step on a nut to pick it up. A squirrel holds three at most. If both step on the same nut, a crow takes it.",
  "Nuts are worth 1, 3 or 5, and they count once they are in your own nest. Walk onto it to put them down.",
  "If the two meet on a square, or swap places, the one that holds fewer nuts takes the best nut of the other.",
  "A garden ends after 90 turns, or when all nuts are put away. More points win the garden, and more gardens win the match.",
];

const STATE = [
  ['state["me"], state["other"]', 'each with "at" and "nest" as (x, y), "holding" as a list of worths, and "stored"'],
  ['state["nuts"]', "a dictionary from (x, y) to worth"],
  ['state["hedges"]', "a set of (x, y)"],
  ['state["turn"], state["turns"]', "the turn now, from 0, and how many there are"],
  ['state["width"], state["height"]', "the size, 11 by 9. (0, 0) is at the top left, and your nest is always on the left"],
];
const HELPERS = [
  ["distances(start, state)", "steps from start to every square, around the hedges"],
  ["toward(target, state)", "the first step of a shortest way there"],
  ["step(at, way, state)", "the square you reach by going that way"],
];

function Rules({ record }: { record: ReturnType<typeof useWorkshop>["arena"] }) {
  return (
    <>
      <p className="mt-3 text-lg text-fg-muted">Two squirrels, one garden. You write the program that runs one of them.</p>
      <ol className="mt-6 space-y-3">
        {RULES.map((r, i) => (
          <li key={i} className="grid grid-cols-[1.5rem_minmax(0,1fr)]">
            <span className="tabular-nums text-fg-subtle">{i + 1}</span>
            {r}
          </li>
        ))}
      </ol>
      <h2 className="head mt-10 text-xl">Opponents</h2>
      <ul className="mt-3 divide-y divide-line border-y border-line">
        {RIVALS.map((r) => (
          <li key={r.id} className="grid gap-x-6 py-3 sm:grid-cols-[minmax(0,1fr)_auto]">
            <span>
              <b className="font-semibold">{r.name}</b>
              <span className="block text-fg-muted">{r.about}</span>
            </span>
            <span className={cn("text-[0.9375rem] tabular-nums", record[r.id]?.won ? "text-good" : "text-fg-subtle")}>{record[r.id] ? `${record[r.id].won} won, ${record[r.id].lost} lost` : "Not met yet"}</span>
          </li>
        ))}
      </ul>
      <h2 className="head mt-10 text-xl">What your program sees</h2>
      <p className="mt-2">
        Each turn the game calls <code className="code-inline">move(state)</code>. Names you set outside the function keep their values from turn to turn, and from garden to garden.
      </p>
      <Terms rows={STATE} />
      <p className="mt-6">
        You can import these from <code className="code-inline">garden</code>:
      </p>
      <Terms rows={HELPERS} />
      <p className="mt-6 text-fg-muted">
        The whole game, house squirrels included, is{" "}
        <a href="/bench/arena.py" download className="link">
          one Python file
        </a>
        . Download it to play thousands of gardens on your own machine: <code className="code-inline">play(code, &quot;nibbler&quot;, range(1000))</code>.
      </p>
    </>
  );
}

function Terms({ rows }: { rows: string[][] }) {
  return (
    <dl className="mt-3 divide-y divide-line border-y border-line">
      {rows.map(([name, what]) => (
        <div key={name} className="py-2.5 sm:grid sm:grid-cols-[15.5rem_minmax(0,1fr)] sm:gap-x-5">
          <dt className="font-mono text-[0.875rem] leading-relaxed">{name}</dt>
          <dd className="text-fg-muted">{what}</dd>
        </div>
      ))}
    </dl>
  );
}
