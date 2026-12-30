"use client";

import Link from "next/link";
import { SectionBar } from "@/components/SectionBar";
import { count } from "@/lib/format";
import { DESK_OPEN } from "@/lib/site";
import { streak, useWorkshop } from "@/lib/workshop/progress";

const TABS = [
  { href: "/workshop/", label: "Overview", match: /^\/workshop\/$/ },
  { href: "/workshop/problems/", label: "Problems", match: /^\/workshop\/problems\// },
  { href: "/workshop/patterns/", label: "Animated", match: /^\/workshop\/patterns\// },
  { href: "/workshop/labs/", label: "Labs", match: /^\/workshop\/labs\// },
  { href: "/workshop/quizzes/", label: "Quizzes", match: /^\/workshop\/quizzes\// },
  { href: "/workshop/interviews/", label: "Interviews", match: /^\/workshop\/interviews\// },
  ...(DESK_OPEN ? [{ href: "/workshop/companies/", label: "Companies", match: /^\/workshop\/companies\// }] : []),
  { href: "/workshop/sheets/", label: "Sheets", match: /^\/workshop\/sheets\// },
  { href: "/workshop/paths/", label: "Paths", match: /^\/workshop\/paths\// },
  { href: "/workshop/duel/", label: "Duels", match: /^\/workshop\/duel\// },
];

/** The Workshop's own navigation. */
export function WorkshopBar() {
  const progress = useWorkshop();
  const days = streak(progress.days);
  const solved = Object.values(progress.problems).filter((p) => p.solved).length;
  return (
    <SectionBar name="The Workshop" tabs={TABS}>
      <Link href="/me/" className="bar-link hidden shrink-0 tabular-nums lg:flex">
        {solved || days ? `${solved} solved, ${count(days, "day")} in a row` : "Your progress"}
      </Link>
    </SectionBar>
  );
}
