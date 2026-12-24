/**
 * The Lab's content model. Everything here is plain data, so lessons can be
 * rendered on the server, passed to client components and indexed for search.
 */

export type Tone = "ink" | "blue" | "plum" | "green" | "orange" | "violet" | "ochre" | "red";
export type TagTone = "plain" | "good" | "warn" | "bad";

export type NodeKind =
  // people and devices
  | "users" | "client" | "phone"
  // traffic
  | "dns" | "cdn" | "balancer" | "gateway"
  // compute
  | "server" | "service" | "worker" | "scheduler" | "monitor" | "auth" | "search" | "model" | "external"
  // state
  | "cache" | "db" | "store" | "lock"
  // asynchronous
  | "queue" | "log"
  // floor markings
  | "zone" | "ring";

export type GlyphName =
  | "server" | "users" | "browser" | "phone" | "db" | "bolt" | "tray" | "log" | "fork" | "gate" | "globe" | "sign"
  | "gear" | "hex" | "box" | "pulse" | "key" | "lock" | "lens" | "clock" | "bell" | "grid" | "spark" | "page"
  | "coin" | "pin" | "cup" | "play" | "shield" | "mail" | "chat" | "cart" | "link" | "flag" | "out";

export type SceneNode = {
  kind: NodeKind;
  /** Cell coordinates: x runs down-right (the next tier), y runs down-left (the next lane). */
  at: [number, number];
  label?: string;
  sub?: string;
  icon?: GlyphName;
  tone?: Tone;
  /** Utilisation, 0–100. Draws a gauge under the label. */
  load?: number;
  tag?: string | { text: string; tone?: TagTone };
  /** down: failed · ghost: planned or removed · hot: overloaded · off: idle */
  state?: "down" | "ghost" | "hot" | "off";
  /** queue / log: [items waiting, slots]. */
  fill?: [number, number];
  /** users: how many figures to draw (1–12). */
  count?: number;
  /** zone: size in cells. */
  size?: [number, number];
  /** ring: radius in cells and the marks sitting on it (degrees clockwise from the top). */
  radius?: number;
  marks?: { deg: number; label?: string; tone?: Tone }[];
};

export type LinkStyle = "solid" | "dashed" | "off" | "blocked";
export type SceneLink = {
  id: string;
  from: string;
  to: string;
  label?: string;
  style: LinkStyle;
  heads: "to" | "both" | "none";
  /** x / y: leave along that axis and turn once. z / s: turn twice. */
  route?: "x" | "y" | "z" | "s";
};

export type PacketKind = "req" | "res" | "write" | "event" | "slow" | "bad" | "ping";
export type SceneFlow = {
  kind: PacketKind;
  /** Sent back along the same path when the packet arrives. */
  back?: PacketKind;
  /** Packets per second. */
  rate: number;
  /** Node ids; a hop with several ids is visited round-robin. */
  path: string[][];
  /** The last hop is refused: packets end in a small cross. */
  dropped?: boolean;
};

export type NoteRow = string | [string, string] | { label: string; value: number; text?: string; tone?: TagTone };
export type SceneNote = { title: string; rows: NoteRow[] };

export type Scene = {
  nodes: Record<string, SceneNode>;
  links: SceneLink[];
  flows: SceneFlow[];
  note?: SceneNote;
};

/* ------------------------------------------------------------------ */
/* Metrics                                                             */
/* ------------------------------------------------------------------ */

export type Metric = {
  key: string;
  label: string;
  /** Appended to numbers: "ms", "%", "/s", … "$" is put in front. */
  unit?: string;
  /** Thresholds. If bad > warn a high value is bad, otherwise a low one is. */
  warn?: number;
  bad?: number;
};
export type MetricValue = number | string;
export type MetricValues = Record<string, MetricValue>;

/* ------------------------------------------------------------------ */
/* Lessons                                                             */
/* ------------------------------------------------------------------ */

export type Level = "beginner" | "intermediate" | "advanced";
export type StepKind = "problem" | "idea" | "build" | "detail" | "tradeoff" | "recap";

/** Text fields accept **bold**, `code` and [[term]] — a term becomes a searchable concept. */
export type Step = {
  title: string;
  /** Timeline label, at most 16 characters. */
  short: string;
  kind: StepKind;
  body: string[];
  aside?: { kind: "key" | "tip" | "careful"; text: string };
  /** "+ added", "- removed", "~ changed". */
  changed?: string[];
  metrics?: MetricValues;
  scene: Scene;
};

export type Lesson = {
  id: string;
  title: string;
  summary: string;
  minutes: number;
  level: Level;
  metrics: Metric[];
  /** What the reader takes away, ticked off when `step` (1-based) is reached. */
  goals: { text: string; step: number }[];
  /** Chapters of the library that cover this in depth: "book-slug/chapter-slug". */
  reads?: string[];
  steps: Step[];
};

export type LabModule = { id: string; title: string; about: string; accent: string; lessons: Lesson[] };

/** Points at a lesson step: "caching/4" (1-based). */
export type StepRef = string;

/* ------------------------------------------------------------------ */
/* Practice                                                            */
/* ------------------------------------------------------------------ */

type ExerciseBase = {
  id: string;
  title: string;
  blurb: string;
  level: Level;
  minutes: number;
  /** The lesson this exercise belongs to. */
  lesson: string;
};
type Outcome = { scene: Scene; values: MetricValues };

export type Incident = ExerciseBase & {
  kind: "incident";
  brief: string[];
  ask: string;
  gauges: Metric[];
  start: Outcome;
  options: (Outcome & { text: string; verdict: "best" | "ok" | "bad"; title: string; why: string[] })[];
  takeaway: string;
  see: StepRef;
};

export type Spot = ExerciseBase & {
  kind: "spot";
  brief: string[];
  ask: string;
  gauges: Metric[];
  start: Outcome;
  /** Keyed by node id. */
  targets: Record<string, Outcome & { name: string; right: boolean; title: string; why: string[]; see: StepRef }>;
  takeaway: string;
  see: StepRef;
};

export type DrillQuestion = { text: string; unit: string; answer: number; working: string[]; /** Accepted factor either way; default 2. */ within?: number };
export type Drill = ExerciseBase & {
  kind: "drill";
  handy: string[];
  rule: string;
  round: () => DrillQuestion[];
  see: StepRef;
};

export type Quiz = ExerciseBase & {
  kind: "quiz";
  questions: { q: string; options: string[]; answer: number; why: string; see: StepRef }[];
};

export type Exercise = Incident | Spot | Drill | Quiz;

/* ------------------------------------------------------------------ */
/* Blueprints                                                          */
/* ------------------------------------------------------------------ */

export type Blueprint = {
  id: string;
  title: string;
  blurb: string;
  example: string;
  icon: GlyphName;
  tone: Tone;
  traits: string[];
  /** What the slider counts: "users", "orders a day". */
  unit: string;
  gauges: Metric[];
  /** Keyed by node id: what each part of the diagram is for. */
  parts: Record<string, { name: string; what: string; see: StepRef }>;
  stages: {
    /** Slider mark: "100", "10K". */
    mark: string;
    title: string;
    story: string[];
    adds: { part: string; name?: string; why: string; see: StepRef }[];
    notYet: { name: string; why: string }[];
    /** Signals that it is time for the next stage (or, on the last stage, what comes after). */
    grow: string[];
    also: { text: string; see: StepRef }[];
    values: MetricValues;
    scene: Scene;
  }[];
  assumes: string;
  reads?: string[];
};

/* ------------------------------------------------------------------ */
/* Cheatsheets                                                         */
/* ------------------------------------------------------------------ */

export type SheetTable = { head: string[]; rows: (string[] | { cells: string[]; see: StepRef })[] };
export type SheetBlock =
  | { p: string }
  | { list: (string | { text: string; see: StepRef })[] }
  | { steps: string[] }
  | { table: SheetTable }
  | { pairs: [string, string][] }
  | { tip: string }
  | { warn: string };

export type SheetSection =
  | { kind: "path"; title: string; note?: string; steps: { title: string; text: string; see: StepRef }[] }
  | { kind: "numbers"; title: string; note?: string; items: { n: string; text: string }[] }
  | { kind: "table"; title: string; note?: string; table: SheetTable }
  | { kind: "cards"; title: string; note?: string; lesson?: string; cards: { title: string; wide?: boolean; blocks: SheetBlock[]; see?: StepRef[] }[] };

export type Sheet = { id: string; title: string; about: string; summary: string; module?: string; icon?: GlyphName; sections: SheetSection[] };
