/**
 * The Bench's projects: labs written as Markdown files in content/projects.
 *
 * After the front matter comes what the project is about, then its steps:
 *
 *   # step-id: Title        followed by the idea, and
 *   ## File name.py         a file the learner edits, as it is at the start
 *   ## Given name.py        a file that is only read
 *   ## Carry name.py        a file finished in an earlier step, only read
 *   ## Run name.py          the program behind the Run button
 *   ## Solution name.py     the finished file
 *   ## Task task-id: Title  what to do, with "### Check …" blocks and "### Hints"
 *
 * scripts/bench-projects.py checks that every solution passes and no starting
 * file does. Server only.
 */
import fs from "node:fs";
import path from "node:path";
import type { Lab, LabStep, LabTask } from "@/lib/workshop/types";
import { bullets, fence, files, frontMatter, list, need, ROOT, set } from "./content";

/** Split on headings of one level, leaving fenced code alone. The text before the first is under "". */
function split(body: string, level: number): [name: string, text: string][] {
  const mark = `${"#".repeat(level)} `;
  const out: [string, string][] = [["", ""]];
  let fenced = false;
  for (const line of body.split("\n")) {
    if (line.startsWith("```")) fenced = !fenced;
    if (!fenced && line.startsWith(mark)) out.push([line.slice(mark.length).trim(), ""]);
    else out[out.length - 1][1] += `${line}\n`;
  }
  return out;
}

const named = (text: string, where: string): [id: string, title: string] => {
  const m = text.match(/^([\w-]+): (.+)$/);
  if (!m) throw new Error(`${where}: "${text}" should look like "some-id: Some title"`);
  return [m[1], m[2]];
};

function readTask(head: string, text: string, where: string): LabTask {
  const [id, title] = named(head, where);
  const parts = split(text, 3);
  const tests = parts.filter(([n]) => n.startsWith("Check ")).map(([n, t], i) => ({ id: `c${i + 1}`, name: set(n.slice(6)), code: fence(t) }));
  if (!tests.length) throw new Error(`${where}: task ${id} has no checks`);
  return { id, title: set(title), body: parts[0][1].trim(), tests, hints: bullets(parts.find(([n]) => n === "Hints")?.[1]).map(set) };
}

function readProject(file: string): Lab & { order: number } {
  const id = file.replace(/\.md$/, "");
  const { meta, body } = frontMatter(fs.readFileSync(path.join(ROOT, "projects", file), "utf8"), file);
  const [[, about], ...blocks] = split(body, 1);
  const finished: Record<string, string> = {};
  const steps = blocks.map(([head, text]): LabStep => {
    const [stepId, title] = named(head, file);
    const [[, intro], ...parts] = split(text, 2);
    const step: LabStep = { id: stepId, title: set(title), body: intro.trim(), files: {}, readOnly: [], main: "", tasks: [], solution: {} };
    for (const [name, t] of parts) {
      const at = name.indexOf(" ");
      const [what, rest] = [name.slice(0, at), name.slice(at + 1)];
      if (what === "Task") step.tasks.push(readTask(rest, t, `${file}, ${stepId}`));
      else if (what === "Solution") step.solution[rest] = finished[rest] = fence(t);
      else if (what === "Carry") {
        if (!finished[rest]) throw new Error(`${file}, ${stepId}: no earlier step finishes ${rest}`);
        step.files[rest] = finished[rest];
        step.readOnly!.push(rest);
      } else if (what === "File" || what === "Given" || what === "Run") {
        step.files[rest] = fence(t);
        if (what === "Given") {
          step.readOnly!.push(rest);
          finished[rest] = step.files[rest];
        }
        if (what === "Run") step.main = rest;
      } else throw new Error(`${file}, ${stepId}: unknown section "${name}"`);
    }
    if (!step.main || !step.tasks.length) throw new Error(`${file}, ${stepId}: needs a "Run" file and a task`);
    return step;
  });
  return {
    id,
    title: need(meta, "title", file),
    order: Number(need(meta, "order", file)),
    kind: "project",
    lang: "python",
    level: need(meta, "level", file) as Lab["level"],
    summary: set(need(meta, "summary", file)),
    about: about.trim(),
    chapters: list(meta.reads),
    packages: ["numpy"],
    home: "/bench/projects/",
    steps,
  };
}

let cache: (Lab & { order: number })[] | undefined;

export function projects(): Lab[] {
  if (cache && process.env.NODE_ENV === "production") return cache;
  return (cache = files("projects").map(readProject).sort((a, b) => a.order - b.order));
}
export const getProject = (id: string) => projects().find((p) => p.id === id);
