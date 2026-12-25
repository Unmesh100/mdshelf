/** The subjects of the Bench, in the order they are best met. */
export const TOPICS = [
  { id: "arrays", name: "Thinking in arrays", about: "Say it with whole arrays instead of loops." },
  { id: "algebra", name: "Linear algebra", about: "Solve, rotate, project and squash." },
  { id: "chance", name: "Probability and statistics", about: "Uncertainty, tests and information." },
  { id: "tables", name: "Learning from tables", about: "The classic models, written out by hand." },
  { id: "measuring", name: "Measuring models", about: "Know how good it is, and when it goes stale." },
  { id: "networks", name: "Neural networks", about: "Forward, backward, and the tricks that keep training stable." },
  { id: "language", name: "Language models", about: "Tokens, attention, sampling and serving." },
  { id: "making", name: "Making pictures", about: "Models that turn noise into something new." },
] as const;

export type TopicId = (typeof TOPICS)[number]["id"];
export const getTopic = (id: string) => TOPICS.find((t) => t.id === id);

/** The subjects of the interactive lessons. The last one looks inside language models. */
export const SUBJECTS = [
  { id: "algebra", name: "Vectors and matrices", about: "Arrows, grids, and what a matrix does to them." },
  { id: "calculus", name: "Slopes and gradients", about: "How a small change here becomes a change there." },
  { id: "chance", name: "Chance", about: "Beliefs, averages and things that hop between states." },
  { id: "statistics", name: "Deciding from data", about: "How sure you can be, and how you can fool yourself." },
  { id: "information", name: "Information", about: "Surprise, measured in bits." },
  { id: "optimising", name: "Finding the bottom", about: "Step sizes, momentum and keeping weights small." },
  { id: "graphs", name: "Graphs", about: "Learning from who is connected to whom." },
  { id: "inside", name: "Inside a language model", about: "The parts between your prompt and the next word." },
] as const;

export type SubjectId = (typeof SUBJECTS)[number]["id"];
export const getSubject = (id: string) => SUBJECTS.find((s) => s.id === id);
