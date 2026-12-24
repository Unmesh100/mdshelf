"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { streak, useWorkshop } from "@/lib/workshop/progress";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/workshop/", label: "Overview", match: /^\/workshop\/$/ },
  { href: "/workshop/problems/", label: "Problems", match: /^\/workshop\/problems\// },
  { href: "/workshop/patterns/", label: "Animated", match: /^\/workshop\/patterns\// },
  { href: "/workshop/labs/", label: "Labs", match: /^\/workshop\/labs\// },
  { href: "/workshop/quizzes/", label: "Quizzes", match: /^\/workshop\/quizzes\// },
  { href: "/workshop/interviews/", label: "Interviews", match: /^\/workshop\/interviews\// },
  { href: "/workshop/sheets/", label: "Sheets", match: /^\/workshop\/sheets\// },
  { href: "/workshop/paths/", label: "Paths", match: /^\/workshop\/paths\// },
  { href: "/workshop/duel/", label: "Duels", match: /^\/workshop\/duel\// },
];

/** The Workshop's own navigation, under the site header. */
export function WorkshopBar() {
  const pathname = usePathname();
  const path = pathname.endsWith("/") ? pathname : `${pathname}/`;
  const progress = useWorkshop();
  const days = streak(progress.days);
  const solved = Object.values(progress.problems).filter((p) => p.solved).length;

  return (
    <nav aria-label="The Workshop" className="z-30 border-b border-line bg-bg lg:sticky lg:top-[var(--header-h)] print:hidden">
      <div className="flex h-12 items-center gap-6 px-5 sm:px-8">
        <Link href="/workshop/" className="hidden font-serif text-[1.2rem] leading-none tracking-[-0.01em] sm:block">
          The <em>Workshop</em>
        </Link>
        <span className="hidden h-px w-6 bg-line-strong sm:block" aria-hidden />
        <ul className="no-scrollbar flex h-full min-w-0 flex-1 items-stretch gap-5 overflow-x-auto sm:gap-7">
          {TABS.map((tab) => {
            const on = tab.match.test(path);
            return (
              <li key={tab.href} className="flex">
                <Link
                  href={tab.href}
                  aria-current={on ? "page" : undefined}
                  className={cn("label relative flex items-center whitespace-nowrap transition-colors hover:text-fg", on ? "text-fg" : "text-fg-subtle")}
                >
                  {tab.label}
                  <span className={cn("absolute inset-x-0 bottom-0 h-0.5 origin-left bg-accent transition-transform duration-500 [transition-timing-function:var(--ease)]", !on && "scale-x-0")} aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
        <Link href="/me/" className="label hidden shrink-0 items-center gap-3 text-fg-subtle transition-colors hover:text-fg md:flex">
          <span>{solved} solved</span>
          <span aria-hidden>·</span>
          <span>{days} day streak</span>
        </Link>
      </div>
    </nav>
  );
}
