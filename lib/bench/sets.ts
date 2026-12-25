import type { Difficulty } from "@/lib/workshop/types";
import { draw, dice, pickFor } from "./draw";
import type { SubjectId, TopicId } from "./topics";

/**
 * Timed sets. Each is a recipe: which topics its problems come from, and which
 * lessons and book quizzes its short questions come from. A number picks one
 * paper out of all that the recipe allows, so a link with that number gives
 * everybody the same paper.
 */
export type SetSpec = {
  id: string;
  name: string;
  about: string;
  minutes: number;
  /** Problems by difficulty, one entry each. */
  problems: Difficulty[];
  topics: TopicId[];
  questions: number;
  subjects: SubjectId[];
  /** Books whose quizzes add questions. */
  quizzes: string[];
  /** The paper changes with the calendar and is the same for everyone that week. */
  weekly?: boolean;
};

export const SETS: SetSpec[] = [
  {
    id: "week",
    name: "This week’s set",
    about: "Four problems and six short questions from everywhere on the Bench. Everyone gets the same ones, and a new set comes every Monday.",
    minutes: 75,
    problems: ["Easy", "Medium", "Medium", "Hard"],
    topics: ["arrays", "algebra", "chance", "tables", "measuring", "networks", "language", "making"],
    questions: 6,
    subjects: ["algebra", "calculus", "chance", "statistics", "information", "optimising", "graphs", "inside"],
    quizzes: [],
    weekly: true,
  },
  {
    id: "ml-engineer",
    name: "Machine learning engineer",
    about: "Classic models, measuring them honestly, and what goes wrong when they meet the world.",
    minutes: 60,
    problems: ["Easy", "Medium", "Hard"],
    topics: ["arrays", "tables", "measuring", "networks"],
    questions: 8,
    subjects: ["statistics", "optimising"],
    quizzes: ["learning-systems"],
  },
  {
    id: "data-scientist",
    name: "Data scientist",
    about: "Probability, tests, and whether a number means what it seems to mean.",
    minutes: 50,
    problems: ["Easy", "Medium", "Medium"],
    topics: ["chance", "tables", "measuring"],
    questions: 10,
    subjects: ["chance", "statistics", "information"],
    quizzes: [],
  },
  {
    id: "research-engineer",
    name: "Research engineer",
    about: "Gradients by hand, layers from a paper's formula, and the linear algebra underneath.",
    minutes: 70,
    problems: ["Easy", "Medium", "Hard"],
    topics: ["algebra", "networks", "language", "making"],
    questions: 8,
    subjects: ["algebra", "calculus", "optimising", "inside"],
    quizzes: [],
  },
  {
    id: "inference-engineer",
    name: "Inference engineer",
    about: "Attention, caches, smaller numbers and full batches: how a language model gets fast enough.",
    minutes: 70,
    problems: ["Easy", "Medium", "Hard"],
    topics: ["language"],
    questions: 8,
    subjects: ["inside"],
    quizzes: ["generative-systems"],
  },
  {
    id: "ten-questions",
    name: "Ten questions, ten minutes",
    about: "No code. A quick look at what has stuck and what has not.",
    minutes: 10,
    problems: [],
    topics: [],
    questions: 10,
    subjects: ["algebra", "calculus", "chance", "statistics", "information", "optimising", "graphs", "inside"],
    quizzes: [],
  },
];

export const getSet = (id: string) => SETS.find((s) => s.id === id);

export const POINTS: Record<Difficulty, number> = { Easy: 10, Medium: 20, Hard: 30 };
export const QUESTION_POINTS = 5;
export const fullMarks = (s: SetSpec) => s.problems.reduce((n, d) => n + POINTS[d], 0) + s.questions * QUESTION_POINTS;

/** A problem solved earns all its points. A try that passes some of the tests earns up to half. */
export const earned = (d: Difficulty, passed: number, of: number) => (of && passed >= of ? POINTS[d] : Math.floor((POINTS[d] / 2) * (of ? passed / of : 0)));

export type Candidate = { id: string; title: string; difficulty: Difficulty; topic: string };

/** The paper with a given number: which problems and which questions. */
export function paper<Q extends { topic: string }>(s: SetSpec, n: number, problems: Candidate[], questions: Q[]): { problems: Candidate[]; questions: Q[] } {
  const roll = dice(n * 7919 + s.id.length * 104729 + s.id.charCodeAt(0));
  const taken = new Set<string>();
  const chosen = s.problems.map((d, i) => {
    const all = problems.filter((p) => p.difficulty === d);
    // The weekly set walks through the lists, so that nothing comes back soon. Two of a kind take turns.
    const twins = s.problems.filter((x) => x === d).length;
    const nth = s.problems.slice(0, i).filter((x) => x === d).length;
    const p = s.weekly ? all[pickFor(n * twins + nth, all.length)] : draw(all.filter((x) => !taken.has(x.id)), 1, roll)[0];
    taken.add(p.id);
    return p;
  });
  // Questions spread over the subjects before any subject comes twice.
  const piles = draw([...new Set(questions.map((q) => q.topic))], 99, roll).map((t) => draw(questions.filter((q) => q.topic === t), 99, roll));
  const out: Q[] = [];
  for (let k = 0; out.length < s.questions && piles.some((x) => x.length > k); k++) for (const x of piles) if (x[k] && out.length < s.questions) out.push(x[k]);
  return { problems: chosen, questions: out };
}
