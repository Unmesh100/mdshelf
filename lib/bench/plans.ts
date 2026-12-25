/**
 * Plans: one route through the Bench, the books and the Workshop for each of
 * four kinds of work. They are ordinary paths, so their steps tick themselves.
 * A step that points at something missing stops the build.
 */
import { getBook, getChapters } from "@/lib/content";
import { count } from "@/lib/format";
import { boardStep, chapterStep, interviewStep, labStep, quizStep, SOLVE, type Path, type PathStep } from "@/lib/workshop/paths";
import { getBenchProblem, getDataLab, getLesson } from "./content";
import { getPaper } from "./papers";
import { getProject } from "./projects";
import { fullMarks, getSet } from "./sets";
import { topicName } from "./view";

const must = <T,>(x: T | null | undefined, what: string): T => {
  if (!x) throw new Error(`plans.ts: ${what} does not exist`);
  return x;
};

/** A chapter by its number, such as read("learning-systems", 2). */
const read = (book: string, ...numbers: number[]): PathStep[] =>
  numbers.map((n) => must(chapterStep(book, getChapters(book).find((c) => c.number === n)?.slug ?? ""), `chapter ${n} of ${book}`));
const learn = (...ids: string[]): PathStep[] =>
  ids.map((id) => {
    const l = must(getLesson(id), `lesson ${id}`);
    return { kind: "lesson", ref: id, title: l.title, href: `/bench/lessons/${id}/`, detail: `Lesson, ${l.minutes} min`, minutes: l.minutes };
  });
const solve = (...ids: string[]): PathStep[] =>
  ids.map((id) => {
    const p = must(getBenchProblem(id), `problem ${id}`);
    return { kind: "problem", ref: id, title: p.title, href: `/bench/problems/${id}/`, detail: `${topicName(p)}, ${p.difficulty.toLowerCase()}`, minutes: SOLVE[p.difficulty] };
  });
const model = (...ids: string[]): PathStep[] =>
  ids.map((id) => ({ kind: "data", ref: id, title: must(getDataLab(id), `data lab ${id}`).title, href: `/bench/data/${id}/`, detail: "Data lab", minutes: 60 }));
const build = (id: string): PathStep => {
  const l = must(getProject(id), `project ${id}`);
  return { kind: "lab", ref: id, title: l.title, href: `/bench/projects/${id}/`, detail: `Project, ${count(l.steps.length, "step")}`, minutes: 40 * l.steps.length, total: l.steps.reduce((n, s) => n + s.tasks.length, 0) };
};
const rebuild = (id: string): PathStep => {
  const p = must(getPaper(id), `paper ${id}`);
  return { kind: "paper", ref: id, title: p.title, href: `/bench/papers/${id}/`, detail: `Paper, ${count(p.steps.length, "problem")}`, minutes: 20, needs: p.steps.map((s) => s.problem.id) };
};
const timed = (id: string): PathStep => {
  const s = must(getSet(id), `set ${id}`);
  return { kind: "set", ref: id, title: `The ${s.name.toLowerCase()} set`, href: `/bench/sets/${id}/`, detail: `${fullMarks(s)} points, ${s.minutes} min`, minutes: s.minutes };
};
const sketch = (id: string) => must(boardStep(id), `puzzle ${id}`);
const round = (id: string) => must(interviewStep(id), `interview ${id}`);
const lab = (id: string) => must(labStep(id), `lab ${id}`);
const quiz = (book: string) => must(quizStep(book), `quiz of ${book}`);

const LS = "learning-systems";
const GS = "generative-systems";

export function plans(): Path[] {
  const accent = getBook(LS)?.accent ?? "";
  const written: Omit<Path, "href" | "accent" | "weeks">[] = [
    {
      id: "ml-engineer",
      title: "Machine learning engineer",
      about: "From a table of data to a model that runs for years: choosing the problem, clean features, honest measuring, then serving and watching it.",
      milestones: [
        { title: "Think in arrays", steps: [...learn("how-much-they-agree", "what-a-matrix-does"), ...solve("row-lengths", "same-scale", "one-column-each", "every-distance", "best-few")] },
        { title: "Choose the problem, get the data", steps: [...read(LS, 1, 2, 3), ...solve("gaps-in-the-diary", "moving-frames")] },
        { title: "Straight lines, held back", steps: [...learn("the-closest-line", "which-way-is-down", "holding-back"), ...solve("best-fitting-line", "pulling-back", "yes-or-no-line"), ...model("penguins")] },
        { title: "Trees, crowds and neighbours", steps: [...read(LS, 4), ...learn("good-questions"), ...solve("best-question", "nearest-neighbours", "weak-learners"), ...model("cars")] },
        { title: "Know how good it is", steps: [...read(LS, 5), ...learn("how-wide-is-sure", "do-not-peek"), ...solve("four-counts", "good-things-first", "says-eighty-percent", "fair-folds"), ...model("bikes")] },
        { title: "Networks from the inside", steps: [...learn("blame-flows-back", "copy-the-curve", "how-big-a-step"), ...solve("steady-softmax", "price-of-being-wrong", "send-the-blame-back", "adam-step"), build("gradients-by-themselves")] },
        { title: "Into the world, and after", steps: [...read(LS, 6, 7), ...solve("has-it-moved"), sketch("a-payment-in-a-blink"), sketch("what-to-play-next")] },
        { title: "Check yourself", steps: [quiz(LS), round("training-script-review"), round("card-fraud-design"), timed("ml-engineer")] },
      ],
    },
    {
      id: "data-scientist",
      title: "Data scientist",
      about: "Chance first, then experiments, then models: how to tell a real effect from a lucky one, and how to say how sure you are.",
      milestones: [
        { title: "Chance", steps: [...learn("changing-your-mind", "shapes-of-chance", "averages-behave"), ...solve("after-the-test", "two-shelves"), lab("shop-ledger-queries")] },
        { title: "Is the difference real?", steps: [...learn("how-wide-is-sure", "two-ways-to-be-wrong", "do-not-peek"), ...solve("shake-the-sample", "which-button")] },
        { title: "Data before models", steps: [...read(LS, 2, 3), ...solve("one-column-each", "gaps-in-the-diary", "same-scale"), ...model("penguins")] },
        { title: "Models you can explain", steps: [...read(LS, 4), ...learn("the-closest-line", "the-most-likely-story", "holding-back"), ...solve("best-fitting-line", "yes-or-no-line", "pulling-back"), ...model("cars")] },
        { title: "Groups, trees and words", steps: [...learn("good-questions", "longest-shadow"), ...solve("best-question", "gather-round", "spam-or-not", "main-directions"), ...model("bikes", "authors")] },
        { title: "Measure what matters", steps: [...read(LS, 5), ...learn("counting-surprise", "the-wrong-map"), ...solve("four-counts", "fair-race", "says-eighty-percent", "how-far-apart")] },
        { title: "Check yourself", steps: [quiz(LS), round("training-script-review"), timed("data-scientist")] },
      ],
    },
    {
      id: "research-engineer",
      title: "Research engineer",
      about: "Read a formula, write the code, and know why it trains. Linear algebra and gradients first, then transformers and diffusion, piece by piece.",
      milestones: [
        { title: "The algebra underneath", steps: [...learn("what-a-matrix-does", "directions-that-stay", "longest-shadow", "pictures-from-layers"), ...solve("solve-by-hand", "strongest-direction", "square-corners", "small-copy")] },
        { title: "Gradients by hand", steps: [...learn("slope-at-a-point", "which-way-is-down", "blame-flows-back"), ...solve("send-the-blame-back", "adam-step", "short-leash"), build("gradients-by-themselves")] },
        { title: "What keeps deep networks training", steps: [...learn("how-big-a-step", "three-ways-down"), ...solve("same-footing", "warm-up-then-rest", "drop-some", "what-to-remember"), rebuild("residual-networks")] },
        { title: "Attention", steps: [...read(GS, 1), ...learn("text-in-pieces", "who-looks-at-whom", "words-that-turn"), ...solve("glue-the-pairs", "turn-by-position"), rebuild("transformer"), build("a-small-storyteller")] },
        { title: "Teach a trained model", steps: [...read(GS, 5), ...learn("a-small-patch", "this-one-not-that-one"), rebuild("lora"), ...solve("this-one-please")] },
        { title: "Pictures from noise", steps: [...read(GS, 6), rebuild("diffusion"), ...solve("forger-and-judge"), ...model("digits")] },
        { title: "Check yourself", steps: [quiz(GS), round("training-script-review"), round("attention-coding"), timed("research-engineer")] },
      ],
    },
    {
      id: "inference-engineer",
      title: "Inference engineer",
      about: "Take a trained language model and make it quick and cheap to run: caches, smaller numbers, guessing ahead, and full batches.",
      milestones: [
        { title: "What happens between prompt and word", steps: [...read(GS, 1), ...learn("text-in-pieces", "who-looks-at-whom", "picking-the-next-word"), ...solve("who-to-listen-to", "several-listeners", "roll-the-dice-fairly")] },
        { title: "Never do the same work twice", steps: [...learn("keep-what-you-worked-out", "words-that-turn"), ...solve("turn-by-position", "remember-the-keys", "share-the-keys")] },
        { title: "Smaller, and only in part", steps: [...learn("smaller-numbers", "ask-the-right-expert"), ...solve("fewer-bits", "send-it-to-the-experts", "bake-it-in")] },
        { title: "Ahead of itself", steps: [...read(GS, 8), ...learn("guess-then-check", "no-empty-seats"), ...solve("guess-ahead", "keep-a-few-stories"), rebuild("fast-serving")] },
        { title: "Build the engine", steps: [build("a-serving-engine"), sketch("one-model-many-voices"), ...read(LS, 6)] },
        { title: "What goes around it", steps: [...read(GS, 3), build("answers-from-your-notes"), sketch("answers-with-sources")] },
        { title: "Check yourself", steps: [quiz(GS), round("attention-coding"), round("support-answers-design"), timed("inference-engineer")] },
      ],
    },
  ];
  return written.map((p) => ({ ...p, accent, href: `/bench/plans/${p.id}/`, weeks: Math.ceil(minutesOf(p) / (8 * 60)) }));
}

/** All of a plan's steps together. */
export const minutesOf = (p: Pick<Path, "milestones">) => p.milestones.reduce((n, m) => n + m.steps.reduce((k, s) => k + s.minutes, 0), 0);

export const getPlan = (id: string) => plans().find((p) => p.id === id);
