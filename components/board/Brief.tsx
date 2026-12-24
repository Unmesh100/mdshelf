import type { Puzzle } from "@/lib/board/puzzles";

export function DifficultyBadge({ level }: { level: Puzzle["difficulty"] }) {
  const dots = { Easy: 1, Medium: 2, Hard: 3 }[level];
  return (
    <span className="label inline-flex items-center gap-2 rounded-full border border-line-strong px-2.5 py-1 text-fg-muted">
      <span className="flex gap-0.5" aria-hidden>
        {[1, 2, 3].map((n) => (
          <span key={n} className={`size-1.5 rounded-full ${n <= dots ? "bg-accent" : "bg-line-strong"}`} />
        ))}
      </span>
      {level}
    </span>
  );
}

const List = ({ title, items }: { title: string; items: string[] }) => (
  <section className="mt-7">
    <h2 className="label text-fg-subtle">{title}</h2>
    <ul className="mt-2 border-t border-line">
      {items.map((item) => (
        <li key={item} className="border-b border-line py-2 text-[0.88rem] leading-snug text-fg-muted">
          {item}
        </li>
      ))}
    </ul>
  </section>
);

export function Brief({ puzzle, revealed }: { puzzle?: Puzzle; revealed: boolean }) {
  if (!puzzle) {
    return (
      <div>
        <h1 className="display text-[2.4rem]">Blank board</h1>
        <p className="mt-4 text-[0.95rem] leading-relaxed text-fg-muted">
          No brief and no answer. Use it to sketch a system of your own, or to think aloud before an interview.
        </p>
        <HowTo />
      </div>
    );
  }
  return (
    <div>
      <DifficultyBadge level={puzzle.difficulty} />
      <h1 className="display mt-4 text-[2.4rem]">{puzzle.title}</h1>
      <p className="mt-4 text-[0.95rem] leading-relaxed text-fg-muted">{puzzle.description}</p>
      {revealed && <List title="Why this works" items={puzzle.answer.notes} />}
      <List title="It must" items={puzzle.functional} />
      <List title="How well" items={puzzle.nonFunctional} />
      <List title="You may assume" items={puzzle.assumptions} />
      <List title="Expected use" items={puzzle.usage} />
      <HowTo />
    </div>
  );
}

const HowTo = () => (
  <details className="mt-7 border-y border-line py-3 text-[0.88rem] text-fg-muted">
    <summary className="label cursor-pointer text-fg-subtle">How to use the board</summary>
    <ul className="mt-3 list-disc space-y-1.5 pl-4 leading-snug">
      <li>Drag a component onto the board, or press its + button.</li>
      <li>Drag from a dot on one component to another to connect them. You can also tap one dot and then the other.</li>
      <li>Press + on a connection to label it.</li>
      <li>Double-click a component to rename it.</li>
      <li>Right-click a component to remove it, or select it and press Delete.</li>
      <li>Your design is saved in this browser.</li>
    </ul>
  </details>
);
