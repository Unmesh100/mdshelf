/** The title and address of everything on the Bench, for lists of recent work. */
import { RIVALS } from "./arena";
import { benchProblems, dataLabs, lessons } from "./content";
import { projects } from "./projects";
import { SETS } from "./sets";

export function benchNames(): Record<string, { title: string; href: string }> {
  return Object.fromEntries([
    ...benchProblems().map((p) => [`problem:${p.id}`, { title: p.title, href: `/bench/problems/${p.id}/` }]),
    ...lessons().map((l) => [`lesson:${l.id}`, { title: l.title, href: `/bench/lessons/${l.id}/` }]),
    ...dataLabs().map((d) => [`data:${d.id}`, { title: d.title, href: `/bench/data/${d.id}/` }]),
    ...projects().map((l) => [`lab:${l.id}`, { title: l.title, href: `/bench/projects/${l.id}/` }]),
    ...RIVALS.map((r) => [`arena:${r.id}`, { title: r.name, href: "/bench/arena/" }]),
    ...SETS.map((s) => [`set:${s.id}`, { title: s.name, href: `/bench/sets/${s.id}/` }]),
  ]);
}
