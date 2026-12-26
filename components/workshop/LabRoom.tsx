"use client";

import { Gutter } from "@/components/Gutter";
import { strToU8, zipSync } from "fflate";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CheckIcon } from "@/components/icons";
import { clearCode, loadCode, recordTasks, saveCode, useWorkshop } from "@/lib/workshop/progress";
import { loadPackages, request, stop, type Table, type TaskResult } from "@/lib/workshop/runner";
import type { Lab, LabStepView } from "@/lib/workshop/types";
import { cn } from "@/lib/utils";
import { AskAI } from "./AskAI";
import { CodeEditor } from "./CodeEditor";
import { LANG_NAMES } from "@/lib/workshop/langs";
import { Btn, Inline, Kbd, RuntimeBadge, Tabs, useModKey } from "./ui";

type LabInfo = Pick<Lab, "id" | "title" | "kind" | "lang" | "setup" | "packages" | "home"> & { steps: { id: string; title: string }[] };

const KIND_LABEL = { lab: "Lab", bug: "Bug hunt", project: "Project" } as const;

/** One step of a lab: read, edit several files, run, and check the tasks. */
export function LabRoom({ lab, step, index }: { lab: LabInfo; step: LabStepView; index: number }) {
  const mod = useModKey();
  const home = `${lab.home ?? "/workshop/labs/"}${lab.id}/`;
  const names = Object.keys(step.files);
  const scope = (file: string) => `lab:${lab.id}:${step.id}:${file}`;
  const [files, setFiles] = useState<Record<string, string>>(step.files);
  const [open, setOpen] = useState(names.find((n) => !step.readOnly?.includes(n)) ?? names[0]);
  const [panel, setPanel] = useState<"output" | "checks">("checks");
  const [busy, setBusy] = useState<null | "run" | "check">(null);
  const [output, setOutput] = useState<{ stdout: string[]; error?: string; tables?: Table[] } | null>(null);
  const [results, setResults] = useState<Record<string, TaskResult> | null>(null);
  const [hints, setHints] = useState<Record<string, number>>({});
  const progress = useWorkshop();
  const doneBefore = new Set(progress.labs[lab.id]?.[step.id]?.passed ?? []);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- browser-only saved files, read once after hydration */
    setFiles(Object.fromEntries(names.map((n) => [n, step.readOnly?.includes(n) ? step.files[n] : (loadCode(scope(n)) ?? step.files[n])])));
    setResults(null);
    setOutput(null);
    /* eslint-enable react-hooks/set-state-in-effect */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lab.id, step.id]);

  const edit = (text: string) => {
    setFiles((f) => ({ ...f, [open]: text }));
    saveCode(scope(open), text);
  };

  const tests = useMemo(() => step.tasks.flatMap((t) => t.tests.map((x) => ({ ...x, id: `${t.id}/${x.id}` }))), [step.tasks]);
  const limit = lab.lang === "python" ? 20000 : 6000;

  async function onRun() {
    if (busy) return;
    setBusy("run");
    setPanel("output");
    const loaded = await loadPackages(lab.packages);
    const r = loaded.ok ? await request(lab.lang, { kind: "run", files, main: step.main, setup: lab.setup, packages: lab.packages }, { timeoutMs: limit }) : loaded;
    setOutput({ stdout: r.stdout ?? [], error: r.ok ? undefined : r.timedOut ? "Stopped: it ran for too long. Is there a loop that never ends?" : r.error, tables: r.tables });
    setBusy(null);
  }

  async function onCheck() {
    if (busy) return;
    setBusy("check");
    setPanel("checks");
    const loaded = await loadPackages(lab.packages);
    const r = loaded.ok ? await request(lab.lang, { kind: "script", files, tests, setup: lab.setup, packages: lab.packages }, { timeoutMs: limit * 2 }) : loaded;
    if (!r.ok || !r.results) {
      setResults({ __all: { id: "__all", passed: false, error: r.timedOut ? "Stopped: the checks ran for too long. Is there a loop that never ends?" : r.error } });
    } else {
      const map = Object.fromEntries(r.results.map((x) => [x.id, x]));
      setResults(map);
      const passed = step.tasks.filter((t) => t.tests.every((x) => map[`${t.id}/${x.id}`]?.passed)).map((t) => t.id);
      recordTasks(lab.id, step.id, passed, step.tasks.length);
    }
    setBusy(null);
  }

  const resetFile = () => {
    if (!window.confirm(`Put ${open} back as it was at the start of this step?`)) return;
    clearCode(scope(open));
    setFiles((f) => ({ ...f, [open]: step.files[open] }));
  };

  const showSolution = () => {
    if (!(open in step.solution)) return;
    if (!window.confirm(`Replace ${open} with the finished version? Your own version of this file will be lost.`)) return;
    edit(step.solution[open]);
  };

  const download = () => {
    const zip: Record<string, Uint8Array> = {};
    for (const [n, text] of Object.entries(files)) zip[n] = strToU8(text);
    zip["README.md"] = strToU8(readme(lab, step));
    if (lab.lang === "python") zip["check.py"] = strToU8(pythonChecker(step));
    if (lab.lang === "javascript") zip["check.js"] = strToU8(javascriptChecker(step));
    if (lab.lang === "sql" && lab.setup) zip["setup.sql"] = strToU8(lab.setup);
    const blob = new Blob([zipSync(zip)], { type: "application/zip" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${lab.id}-${step.id}.zip`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const taskState = (id: string, count: number) => {
    if (results?.__all) return "fail";
    if (!results) return doneBefore.has(id) ? "pass" : "todo";
    const own = Object.entries(results).filter(([k]) => k.startsWith(`${id}/`));
    if (own.length < count) return "todo";
    return own.every(([, r]) => r.passed) ? "pass" : "fail";
  };
  const passedCount = step.tasks.filter((t) => taskState(t.id, t.tests.length) === "pass").length;
  const prev = lab.steps[index - 1];
  const next = lab.steps[index + 1];
  const readOnly = !!step.readOnly?.includes(open);

  return (
    <div className="relative grid border-b border-line lg:h-[calc(100dvh-var(--header-h)-3rem)] lg:grid-cols-[minmax(0,var(--left,41.667%))_minmax(0,1fr)]">
      {/* Guide */}
      <section aria-label="Guide" className="flex min-h-0 min-w-0 flex-col border-line lg:border-r">
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3 sm:px-8">
          <Link href={home} className="link truncate">
            {KIND_LABEL[lab.kind]}, {lab.title}
          </Link>
          <span className="shrink-0 text-fg-subtle">
            Step {index + 1} of {lab.steps.length}
          </span>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-8 sm:px-8">
          <h1 className="display text-[clamp(1.75rem,2.6vw,2.25rem)]">{step.title}</h1>
          <div className="prose prose-tight mt-5" dangerouslySetInnerHTML={{ __html: step.bodyHtml }} />
          <h2 className="head text-xl mt-10">
            Tasks, {passedCount} of {step.tasks.length} done
          </h2>
          <ol className="mt-4 divide-y divide-line border-y border-line">
            {step.tasks.map((t, k) => {
              const state = taskState(t.id, t.tests.length);
              const shown = hints[t.id] ?? 0;
              return (
                <li key={t.id} className="py-5">
                  <div className="flex items-start gap-3">
                    <span
                      aria-label={state === "pass" ? "Done" : state === "fail" ? "Not passing yet" : "Not checked"}
                      role="img"
                      className={cn("grid size-6 shrink-0 place-items-center rounded-[2px] text-[0.875rem] font-semibold tabular-nums", state === "pass" ? "bg-good text-bg" : state === "fail" ? "bg-bad text-bg" : "bg-sunken")}
                    >
                      {state === "pass" ? <CheckIcon width={15} height={15} strokeWidth={3} /> : k + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="head text-lg">{t.title}</p>
                      <div className="prose prose-tight mt-1 text-[0.9375rem]" dangerouslySetInnerHTML={{ __html: t.bodyHtml }} />
                      {t.hints.slice(0, shown).map((h, i) => (
                        <p key={i} className="mt-2 rounded-lg bg-surface px-4 py-3 text-fg-muted">
                          <b className="font-semibold text-fg">Hint {i + 1}.</b> <Inline text={h} />
                        </p>
                      ))}
                      {shown < t.hints.length && (
                        <button type="button" className="link mt-2 py-1" onClick={() => setHints((h) => ({ ...h, [t.id]: shown + 1 }))}>
                          {shown ? "Show another hint" : "Show a hint"}
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
          <AskAI
            className="mt-8"
            title="Ask AI about this step"
            system="You are a patient programming tutor helping a learner through one step of a hands-on lab. Explain the idea, point at the line that breaks a check, and give the smallest hint that unblocks them. Only write the full code if they ask for it. Keep replies short."
            context={() => {
              const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
              const checks = results
                ? Object.entries(results)
                    .map(([k, r]) => `${k}: ${r.passed ? "passed" : `failed${r.error ? ` (${r.error})` : ""}`}`)
                    .join("\n")
                : "Not checked yet.";
              return `Lab: ${lab.title}, step: ${step.title} (${LANG_NAMES[lab.lang]})\n${text(step.bodyHtml)}\n\nTasks:\n${step.tasks.map((t) => `- ${t.title}: ${text(t.bodyHtml)}`).join("\n")}\n\nFiles:\n${Object.entries(files)
                .map(([n, t]) => `--- ${n}\n${t}`)
                .join("\n")}\n\nCheck results:\n${checks}`;
            }}
          />
          <nav className="mt-10 flex items-center justify-between gap-4 border-t border-line pt-6" aria-label="Steps">
            {prev ? (
              <Link href={`${home}${prev.id}/`} className="link">
                {prev.title}
              </Link>
            ) : (
              <span />
            )}
            {next && (
              <Link href={`${home}${next.id}/`} className="link text-right">
                {next.title}
              </Link>
            )}
          </nav>
        </div>
      </section>
      <Gutter axis="x" resizes="prev" name="--left" unit="%" initial={41.667} min={24} max={70} id="lab" label="Resize the guide and the files" />

      {/* Files */}
      <section aria-label="Files" className="flex min-h-0 min-w-0 flex-col border-t border-line lg:border-t-0">
        <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-2.5 sm:px-5">
          <RuntimeBadge lang={lab.lang} />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Btn size="sm" tone="quiet" onClick={download} title="Download these files with a README and a script that runs the checks on your machine">
              Download
            </Btn>
            {busy ? (
              <Btn size="sm" onClick={() => (stop(lab.lang), setBusy(null))}>
                Stop
              </Btn>
            ) : (
              <Btn size="sm" data-sound="run" onClick={onRun} title={`Run ${step.main} (${mod}+Enter)`}>
                Run
              </Btn>
            )}
            <Btn size="sm" tone="ink" onClick={onCheck} disabled={!!busy} title={`Check the tasks (${mod}+Shift+Enter)`}>
              {busy === "check" ? "Checking…" : "Check"}
            </Btn>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 border-b border-line bg-surface px-2">
          <div role="tablist" aria-label="Files" className="no-scrollbar flex gap-4 overflow-x-auto px-2 sm:px-3">
            {names.map((n) => (
              <button
                key={n}
                type="button"
                role="tab"
                aria-selected={open === n}
                onClick={() => setOpen(n)}
                className="bar-link shrink-0 whitespace-nowrap px-1 py-2.5 font-mono text-[0.875rem]"
              >
                {n}
                {step.readOnly?.includes(n) && <span className="ml-1.5 text-fg-subtle">(read only)</span>}
              </button>
            ))}
          </div>
          {!readOnly && (
            <div className="flex shrink-0 gap-1">
              <Btn size="sm" tone="quiet" onClick={resetFile}>
                Reset file
              </Btn>
              {open in step.solution && (
                <Btn size="sm" tone="quiet" onClick={showSolution}>
                  Solution
                </Btn>
              )}
            </div>
          )}
        </div>
        <CodeEditor
          className="min-h-[22rem] flex-1 overflow-hidden lg:min-h-0"
          value={files[open] ?? ""}
          onChange={edit}
          lang={lab.lang}
          readOnly={readOnly}
          onRun={onRun}
          onSubmit={onCheck}
          label={`${open}, ${LANG_NAMES[lab.lang]}`}
        />
        <Gutter axis="y" resizes="next" name="--out" unit="px" initial={256} min={88} max={(total) => total - 180} id="lab-console" label="Resize the files and the console" />
        <div className="flex h-[var(--out,16rem)] shrink-0 flex-col border-t border-line bg-bg">
          <div className="flex items-center justify-between gap-4 border-b border-line px-4 sm:px-5">
            <Tabs
              label="Console"
              value={panel}
              onChange={setPanel}
              tabs={[
                { id: "checks", label: "Checks" },
                { id: "output", label: lab.lang === "sql" ? "Result" : "Output" },
              ]}
            />
            <span className="hidden text-[0.875rem] text-fg-subtle xl:block">
              <Kbd>{mod}</Kbd> <Kbd>Enter</Kbd> run, <Kbd>{mod}</Kbd> <Kbd>Shift</Kbd> <Kbd>Enter</Kbd> check
            </span>
          </div>
          <div data-console tabIndex={0} role="group" aria-label="Output" className="min-h-0 flex-1 overflow-y-auto px-4 py-4 font-mono text-[0.8125rem] leading-relaxed sm:px-5" aria-live="polite">
            {panel === "output" && <OutputPanel output={output} busy={busy === "run"} main={step.main} />}
            {panel === "checks" &&
              (busy === "check" ? (
                <p className="font-sans text-fg-muted">Checking…</p>
              ) : !results ? (
                <p className="font-sans text-fg-muted">Check runs hidden tests for every task in this step. Your files are saved in this browser as you type.</p>
              ) : results.__all ? (
                <p className="whitespace-pre-wrap text-bad">{results.__all.error}</p>
              ) : (
                <ol className="space-y-2">
                  {step.tasks.flatMap((t) =>
                    t.tests.map((x) => {
                      const r = results[`${t.id}/${x.id}`];
                      return (
                        <li key={`${t.id}/${x.id}`}>
                          <span className={cn("inline-block w-14 font-sans font-semibold", r?.passed ? "text-good" : "text-bad")}>{r?.passed ? "Passed" : "Failed"}</span> <span className="text-fg">{x.name}</span>
                          {r && !r.passed && r.error && <div className="ml-14 whitespace-pre-wrap pl-2 text-bad">{r.error}</div>}
                          {r?.stdout && r.stdout.length > 0 && <div className="ml-14 whitespace-pre-wrap pl-2 text-fg-muted">{r.stdout.slice(0, 20).join("\n")}</div>}
                        </li>
                      );
                    }),
                  )}
                </ol>
              ))}
          </div>
        </div>
      </section>
    </div>
  );
}

function OutputPanel({ output, busy, main }: { output: { stdout: string[]; error?: string; tables?: Table[] } | null; busy: boolean; main: string }) {
  if (busy) return <p className="font-sans text-fg-muted">Running {main}…</p>;
  if (!output) return <p className="font-sans text-fg-muted">Run executes {main} and shows what it prints.</p>;
  return (
    <div>
      {output.stdout.length > 0 && <pre className="whitespace-pre-wrap">{output.stdout.slice(0, 400).join("\n")}</pre>}
      {output.tables?.map((t, k) => <ResultTable key={k} table={t} />)}
      {output.error && <pre className="mt-2 whitespace-pre-wrap text-bad">{output.error}</pre>}
      {!output.error && !output.stdout.length && !output.tables?.length && <p className="font-sans text-fg-subtle">It ran, and printed nothing.</p>}
    </div>
  );
}

function ResultTable({ table }: { table: Table }) {
  return (
    <div className="mb-4 overflow-x-auto">
      <table className="border-collapse text-[0.8125rem]">
        <thead>
          <tr>
            {table.columns.map((c) => (
              <th key={c} className="border border-line bg-surface px-2 py-1 text-left font-medium">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.values.slice(0, 200).map((row, r) => (
            <tr key={r}>
              {row.map((v, c) => (
                <td key={c} className="border border-line px-2 py-1">
                  {v === null ? <span className="text-fg-subtle">NULL</span> : String(v)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {table.values.length > 200 && <p className="font-sans text-fg-subtle">{table.values.length - 200} more rows</p>}
    </div>
  );
}

function readme(lab: LabInfo, step: LabStepView): string {
  const run = lab.lang === "python" ? "python3 check.py" : lab.lang === "javascript" ? "node check.js" : "sqlite3 lab.db < setup.sql, then run each .sql file against lab.db";
  const tasks = step.tasks.map((t, k) => `${k + 1}. ${t.title}`).join("\n");
  return `# ${lab.title}: ${step.title}\n\nFrom the mdshelf Workshop.\n\n## Tasks\n\n${tasks}\n\n## Check your work${lab.packages?.length ? `\n\nIt needs ${lab.packages.join(" and ")}: pip install ${lab.packages.join(" ")}` : ""}\n\n    ${run}\n`;
}

function pythonChecker(step: LabStepView): string {
  const tests = step.tasks.flatMap((t) => t.tests.map((x) => [t.title, x.name, x.code ?? ""]));
  return `"""Run the step's checks on your own machine: python3 check.py"""
import json
import sys
import traceback

sys.path.insert(0, ".")
TESTS = json.loads(${JSON.stringify(JSON.stringify(tests))})

passed = 0
for task, name, code in TESTS:
    try:
        exec(compile(code, "check", "exec"), {"__name__": "__check__"})
        print(f"PASS  {task}: {name}")
        passed += 1
    except AssertionError as e:
        print(f"FAIL  {task}: {name}: {e or 'a check did not hold'}")
    except Exception:
        print(f"ERROR {task}: {name}")
        traceback.print_exc(limit=3)
print(f"{passed} of {len(TESTS)} checks passed")
`;
}

function javascriptChecker(step: LabStepView): string {
  const tests = step.tasks.flatMap((t) => t.tests.map((x) => ({ task: t.title, name: x.name, code: x.code ?? "" })));
  return `// Run the step's checks on your own machine: node check.js
"use strict";
const path = require("node:path");
const TESTS = ${JSON.stringify(tests, null, 2)};

const show = (v) => { try { return JSON.stringify(v); } catch { return String(v); } };
const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((key) => [key, x[key]])) : x));
const fail = (msg) => { const e = new Error(msg); e.name = "AssertionError"; throw e; };
const assert = (cond, msg) => cond || fail(msg || "Expected a true value.");
assert.ok = assert;
assert.equal = (got, want, msg) => Object.is(got, want) || fail(msg || \`Expected \${show(want)}, got \${show(got)}.\`);
assert.notEqual = (got, bad, msg) => !Object.is(got, bad) || fail(msg || \`Did not expect \${show(bad)}.\`);
assert.deepEqual = (got, want, msg) => canon(got) === canon(want) || fail(msg || \`Expected \${show(want)}, got \${show(got)}.\`);
assert.close = (got, want, msg) => (typeof got === "number" && Math.abs(got - want) <= 1e-6 * Math.max(1, Math.abs(want))) || fail(msg || \`Expected about \${want}, got \${show(got)}.\`);
assert.throws = (fn, pattern, msg) => { try { fn(); } catch (e) { if (pattern && !new RegExp(pattern).test(String(e && e.message))) fail(msg || \`It threw, but with "\${e && e.message}".\`); return true; } return fail(msg || "Expected it to throw, and it did not."); };
assert.rejects = async (fn, pattern, msg) => { try { await fn(); } catch (e) { if (pattern && !new RegExp(pattern).test(String(e && e.message))) fail(msg || \`It failed, but with "\${e && e.message}".\`); return true; } return fail(msg || "Expected it to fail, and it did not."); };

(async () => {
  let passed = 0;
  for (const t of TESTS) {
    for (const k of Object.keys(require.cache)) if (k.startsWith(__dirname) && !k.endsWith("check.js")) delete require.cache[k];
    const req = (p) => require(path.resolve(__dirname, p));
    try {
      await new Function("require", "assert", \`return (async () => {\\n\${t.code}\\n})();\`)(req, assert);
      console.log(\`PASS  \${t.task}: \${t.name}\`);
      passed++;
    } catch (e) {
      console.log(\`FAIL  \${t.task}: \${t.name}: \${e && e.message}\`);
    }
  }
  console.log(\`\${passed} of \${TESTS.length} checks passed\`);
})();
`;
}
