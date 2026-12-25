import type { Metadata } from "next";
import { PageHead } from "@/components/lab/PageHead";
import { DuelPicker } from "@/components/workshop/DuelPicker";
import { problemSummaries } from "@/lib/workshop/sheets";

export const metadata: Metadata = {
  title: "Duels in the Workshop",
  description: "Race a friend on the same problem. Each of you solves it on your own clock, and the results travel in a link.",
};

export default function DuelPage() {
  return (
    <>
      <PageHead title="Duels">
        Pick a problem and solve it against the clock. You get a link with your time in it; your friend opens it, solves the same problem, and sends their result back. No accounts, nothing stored on a server: the results live in the link.
      </PageHead>
      <div className="mx-auto max-w-[96rem] px-5 pb-24 sm:px-8">
        <DuelPicker problems={problemSummaries()} />
        <ol className="mt-14 max-w-[44rem] list-decimal space-y-3 pl-6 text-lg text-fg-muted marker:font-semibold marker:text-fg">
          <li className="pl-2">Start the clock. Hints and the solution are hidden until you finish.</li>
          <li className="pl-2">Your time stops at your first accepted submission. Copy the duel link.</li>
          <li className="pl-2">Your friend solves it and sends the link back with both results. It works on trust: the clock is only as honest as the players.</li>
        </ol>
      </div>
    </>
  );
}
