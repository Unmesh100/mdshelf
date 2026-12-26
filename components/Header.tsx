"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { NavBook } from "@/lib/content";
import { hours, OPEN_MENU_EVENT } from "@/lib/format";
import { ROOMS } from "@/lib/rooms";
import { REPO, SITE } from "@/lib/site";
import { usePresence } from "@/lib/use-presence";
import { GitHubMark } from "./GitHubMark";
import { CloseIcon, MenuIcon } from "./icons";
import { MENU_EXIT_MS, MenuOverlay } from "./MenuOverlay";
import { Search } from "./Search";
import { ThemeToggle } from "./ThemeToggle";

export function Header({ nav }: { nav: NavBook[] }) {
  const pathname = usePathname();
  const place = pathname.split("/")[1];
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  // The header stays above the open menu, so its Menu button also closes it.
  const { mounted, closing } = usePresence(menuOpen, MENU_EXIT_MS);

  useEffect(() => {
    const onOpen = () => setMenuOpen(true);
    window.addEventListener(OPEN_MENU_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_MENU_EVENT, onOpen);
  }, []);

  return (
    <>
      <header style={{ viewTransitionName: "site-header" }} className={`sticky top-0 h-[var(--header-h)] border-b border-line bg-bg ${mounted ? "z-[75]" : "z-40"}`}>
        <div className="flex h-full items-center gap-8 px-[var(--gutter)]">
          <Link href="/" className="mark -my-3 flex items-center gap-2.5 py-3" aria-label={`${SITE.name}, home`}>
            <Mark nav={nav} />
            <span className="text-[1.3125rem] font-[640] leading-none tracking-[-0.045em]">{SITE.name}</span>
          </Link>
          <nav aria-label="Main" className="hidden h-full md:block">
            <ul className="flex h-full gap-6">
              <li className="flex">
                <Link href="/#index" className="bar-link">
                  Chapters
                </Link>
              </li>
              {ROOMS.map((room) => (
                <li key={room.slug} className="flex">
                  <Link href={`/${room.slug}/`} aria-current={place === room.slug ? "page" : undefined} className="bar-link">
                    {room.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="ml-auto flex items-center gap-1">
            <Search />
            <a href={REPO.url} target="_blank" rel="noopener noreferrer" aria-label={`${REPO.name} on GitHub`} className="icon-btn max-sm:hidden">
              <GitHubMark />
            </a>
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              className="btn-ink ml-1 !min-h-10 !gap-2 !px-3 !text-[0.9375rem]"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
            >
              {menuOpen ? <CloseIcon /> : <MenuIcon />}
              <span className="max-sm:hidden" aria-hidden>
                Menu
              </span>
            </button>
          </div>
        </div>
      </header>
      <MenuOverlay nav={nav} open={menuOpen} mounted={mounted} closing={closing} onClose={closeMenu} />
    </>
  );
}

/** Spines are not all the same height. */
const TALL = [44, 39, 42, 38, 44, 40];

/** The shelf in miniature: six spines in their cloths, each as thick as its book is long. */
function Mark({ nav }: { nav: NavBook[] }) {
  const widths = nav.map((b) => hours(b.minutes));
  const total = widths.reduce((a, b) => a + b, 0);
  let x = 0;
  return (
    <svg viewBox={`0 0 ${total + nav.length - 1} 44`} className="h-[1.375rem] w-auto" aria-hidden>
      {nav.map((b, i) => {
        const tall = TALL[i % TALL.length];
        const rect = <rect key={b.slug} className="mark-spine" style={{ ["--i" as string]: i }} x={x} y={44 - tall} width={widths[i]} height={tall} fill={b.accent} />;
        x += widths[i] + 1;
        return rect;
      })}
    </svg>
  );
}
