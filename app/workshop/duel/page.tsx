import type { Metadata } from "next";
import { PageHead } from "@/components/lab/PageHead";
import { DuelPicker } from "@/components/workshop/DuelPicker";
import { problemSummaries } from "@/lib/workshop/sheets";

export const metadata: Metadata = {
  title: "Duels — The Workshop",
  description: "Race a friend on the same problem. Each of you solves it on your own clock, and the results travel in a link.",
};

export default function DuelPage() {
  return (
    <>
      <PageHead label="(Duels)" title={<>Same problem, <em>two clocks.</em></>}>
        Pick a problem and solve it against the clock. You get a link with your time in it; your friend opens it, solves the same problem, and sends their result back. No accounts, nothing stored on a server: the results live in the link.
      </PageHead>
      <div className="mx-auto max-w-[100rem] px-5 pb-24 sm:px-8">
        <DuelPicker problems={problemSummaries()} />
        <ol className="mt-14 grid max-w-4xl gap-6 text-fg-muted sm:grid-cols-3">
          <li>
            <p className="label text-fg-subtle">1</p>
            <p className="mt-2">Start the clock. Hints and the solution are hidden until you finish.</p>
          </li>
          <li>
            <p className="label text-fg-subtle">2</p>
            <p className="mt-2">Your time stops at your first accepted submission. Copy the duel link.</p>
          </li>
          <li>
            <p className="label text-fg-subtle">3</p>
            <p className="mt-2">Your friend solves it and sends the link back with both results. It works on trust: the clock is only as honest as the players.</p>
          </li>
        </ol>
      </div>
    </>
  );
}
