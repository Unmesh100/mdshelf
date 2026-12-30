import { FurtherReading } from "@/components/reading/FurtherReading";
import type { Puzzle } from "@/lib/board/puzzles";
import type { Reading } from "@/lib/reading";

const List = ({ title, items }: { title: string; items: string[] }) => (
  <section className="mt-7">
    <h2 className="head text-base">{title}</h2>
    <ul className="mt-1.5 list-disc space-y-1.5 pl-5 marker:text-fg-subtle">
      {items.map((item) => (
        <li key={item} className="text-[0.9375rem] leading-snug text-fg-muted">
          {item}
        </li>
      ))}
    </ul>
  </section>
);

export function Brief({ puzzle, reading, revealed }: { puzzle?: Puzzle; reading: Reading[]; revealed: boolean }) {
  if (!puzzle) {
    return (
      <div>
        <h1 className="display text-[1.75rem]">Blank board</h1>
        <p className="mt-4 text-[0.9375rem] leading-relaxed text-fg-muted">
          No brief and no answer. Use it to sketch a system of your own, or to think aloud before an interview.
        </p>
        <HowTo />
      </div>
    );
  }
  return (
    <div>
      <h1 className="display text-[1.75rem]">{puzzle.title}</h1>
      <p className="mt-2 text-fg-subtle">{puzzle.difficulty}</p>
      <p className="mt-4 leading-relaxed text-fg-muted">{puzzle.description}</p>
      {revealed && (
        <>
          <List title="Why this works" items={puzzle.answer.notes} />
          <FurtherReading items={reading} title="How others built it" className="mt-7" />
        </>
      )}
      <List title="It must" items={puzzle.functional} />
      <List title="How well" items={puzzle.nonFunctional} />
      <List title="You may assume" items={puzzle.assumptions} />
      <List title="Expected use" items={puzzle.usage} />
      <HowTo />
    </div>
  );
}

const HowTo = () => (
  <details className="mt-8 border-t border-line py-4 text-[0.9375rem] text-fg-muted">
    <summary className="font-semibold text-fg">How to use the board</summary>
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
