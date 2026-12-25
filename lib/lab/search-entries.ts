import type { SearchEntry } from "@/lib/search";
import { blueprints, EXERCISE_KINDS, exercises, lessonHref, modules, moduleOf, sheets } from "./catalog";
import { termsIn } from "./text";
import { TONE_ACCENT } from "./tones";

/** Everything in the Lab that ⌘K should find: lessons, their steps, named concepts and the rest. */
export function labEntries(): SearchEntry[] {
  const entries: SearchEntry[] = [];
  const lab = { book: "lab", bookShort: "The Lab" };
  const concepts = new Set<string>();
  let number = 0;

  for (const module of modules) {
    for (const lesson of module.lessons) {
      const common = { ...lab, accent: module.accent, chapter: lesson.title };
      entries.push({ ...common, kind: "lesson", title: lesson.title, href: lessonHref(lesson.id), number: ++number, chapter: module.title, words: `${lesson.id.replaceAll("-", " ")} ${lesson.summary}` });
      lesson.steps.forEach((step, i) => {
        const href = lessonHref(lesson.id, i + 1);
        // A concept belongs to the first step that names it.
        for (const term of [...step.body, step.aside?.text ?? ""].flatMap(termsIn)) {
          const key = term.toLowerCase();
          if (concepts.has(key)) continue;
          concepts.add(key);
          entries.push({ ...common, kind: "concept", title: term[0].toUpperCase() + term.slice(1), href, number: i + 1 });
        }
        if (step.kind !== "recap") entries.push({ ...common, kind: "step", title: step.title, href, number: i + 1, words: step.short });
      });
    }
  }
  exercises.forEach((e, i) =>
    entries.push({ ...lab, kind: "exercise", accent: moduleOf(e.lesson).accent, title: e.title, href: `/lab/practice/${e.id}/`, chapter: EXERCISE_KINDS.find((k) => k.kind === e.kind)!.title, number: i + 1, words: e.blurb }),
  );
  blueprints.forEach((b, i) =>
    entries.push({ ...lab, kind: "blueprint", accent: TONE_ACCENT[b.tone], title: b.title, href: `/lab/blueprints/${b.id}/`, chapter: `${b.stages[0].mark} to ${b.stages.at(-1)!.mark} ${b.unit}`, number: i + 1, words: `${b.example} ${b.traits.join(" ")}` }),
  );
  sheets.forEach((s, i) =>
    entries.push({ ...lab, kind: "sheet", accent: modules.find((m) => m.id === s.module)?.accent ?? "#2443d6", title: `${s.title} cheatsheet`, href: `/lab/cheatsheets/${s.id}/`, chapter: "Cheatsheets", number: i + 1, words: s.about }),
  );
  return entries;
}
