"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useProgress } from "@/lib/lab/progress";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/lab/", label: "Learn", match: /^\/lab\/(learn\/.*)?$/ },
  { href: "/lab/practice/", label: "Practice", match: /^\/lab\/practice\// },
  { href: "/lab/blueprints/", label: "Blueprints", match: /^\/lab\/blueprints\// },
  { href: "/lab/cheatsheets/", label: "Cheatsheets", match: /^\/lab\/cheatsheets\// },
];

/** The Lab's own navigation, under the site header. */
export function LabBar({ total }: { total: number }) {
  const pathname = usePathname();
  const path = pathname.endsWith("/") ? pathname : `${pathname}/`;
  const { lessons } = useProgress();
  const done = Object.values(lessons).filter((l) => l.done).length;

  return (
    <nav data-lab-bar aria-label="The Lab" className="z-30 border-b border-line bg-bg lg:sticky lg:top-[var(--header-h)] print:hidden">
      <div className="flex h-12 items-center gap-6 px-5 sm:px-8">
        <Link href="/lab/" className="hidden font-serif text-[1.2rem] leading-none tracking-[-0.01em] sm:block">
          The <em>Lab</em>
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
                  className={cn("label relative flex items-center transition-colors hover:text-fg", on ? "text-fg" : "text-fg-subtle")}
                >
                  {tab.label}
                  <span className={cn("absolute inset-x-0 bottom-0 h-0.5 origin-left bg-accent transition-transform duration-500 [transition-timing-function:var(--ease)]", !on && "scale-x-0")} aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
        <Link href="/lab/#course" className="label hidden shrink-0 items-center gap-3 text-fg-subtle transition-colors hover:text-fg md:flex">
          <span className="h-1 w-20 overflow-hidden rounded-full bg-sunken" aria-hidden>
            <span className="block h-full rounded-full bg-accent transition-[width] duration-700" style={{ width: `${(100 * Math.min(done, total)) / Math.max(1, total)}%` }} />
          </span>
          {done} / {total} lessons
        </Link>
      </div>
    </nav>
  );
}
