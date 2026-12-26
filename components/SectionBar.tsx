"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useRef } from "react";

export type SectionTab = { href: string; label: string; match: RegExp };

/** The second bar, under the site header: the pages of the Lab or of the Workshop. */
export function SectionBar({ name, tabs, children, ...rest }: { name: string; tabs: SectionTab[]; children?: ReactNode; "data-lab-bar"?: boolean }) {
  const pathname = usePathname();
  const path = pathname.endsWith("/") ? pathname : `${pathname}/`;
  const list = useRef<HTMLUListElement>(null);

  // On a phone the row of tabs is wider than the screen: bring the current one into view.
  useEffect(() => {
    const row = list.current;
    const tab = row?.querySelector<HTMLElement>("[aria-current=page]");
    if (row && tab) row.scrollLeft = tab.offsetLeft - row.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2;
  }, [path]);

  return (
    <nav {...rest} aria-label={name} className="z-30 border-b border-line bg-bg lg:sticky lg:top-[var(--header-h)] print:hidden">
      <div className="flex h-12 items-stretch gap-8 px-[var(--gutter)]">
        <ul ref={list} className="edge-fade no-scrollbar flex min-w-0 flex-1 gap-6 overflow-x-auto">
          {tabs.map((tab) => (
            <li key={tab.href} className="flex">
              <Link href={tab.href} aria-current={tab.match.test(path) ? "page" : undefined} className="bar-link">
                {tab.label}
              </Link>
            </li>
          ))}
        </ul>
        {children}
      </div>
    </nav>
  );
}
