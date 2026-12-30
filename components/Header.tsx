"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { NavBook } from "@/lib/content";
import { bookStyle, OPEN_MENU_EVENT } from "@/lib/format";
import { ROOMS } from "@/lib/rooms";
import { REPO, SITE, SPONSOR } from "@/lib/site";
import { usePresence } from "@/lib/use-presence";
import { AccountButton } from "./auth/AccountButton";
import { GitHubMark } from "./GitHubMark";
import { MENU_EXIT_MS, MenuOverlay } from "./MenuOverlay";
import { Search } from "./Search";
import { SoundToggle } from "./SoundToggle";
import { SponsorMark } from "./SponsorMark";
import { ThemeToggle } from "./ThemeToggle";

export function Header({ nav }: { nav: NavBook[] }) {
  const pathname = usePathname();
  const place = pathname.split("/")[1];
  // The leaning book in the mark is bound in the cloth of the book you are reading.
  const cloth = nav.find((b) => b.slug === place)?.accent ?? "#2443d6";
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
      <header style={{ viewTransitionName: "site-header" }} className={`site-header sticky top-0 h-[var(--header-h)] border-b border-line ${mounted ? "z-[75]" : "z-40"}`}>
        <div className="flex h-full items-center gap-3 px-[var(--gutter)] sm:gap-8">
          <Link
            href="/"
            className="mark -my-3 flex items-center gap-1.5 py-3 sm:gap-2"
            aria-label={`${SITE.name}, home`}
          >
            <Mark cloth={cloth} />
            <span className="mark-word text-[1.25rem] font-[640] leading-none tracking-[-0.045em] sm:text-[1.3125rem]">{SITE.name}</span>
          </Link>
          <nav aria-label="Main" className="hidden h-full lg:block">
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

          <div className="ml-auto flex items-center gap-0 sm:gap-1">
            <Search />
            <a href={SPONSOR.url} target="_blank" rel="noopener noreferrer" aria-label="Sponsor on GitHub" className="sponsor-btn">
              <SponsorMark className="sponsor-mark" />
              <span className="hidden sm:inline">Sponsor</span>
            </a>
            <a href={REPO.url} target="_blank" rel="noopener noreferrer" aria-label={`${REPO.name} on GitHub`} className="icon-btn max-sm:hidden">
              <GitHubMark />
            </a>
            <SoundToggle />
            <ThemeToggle />
            <AccountButton />
            <button
              type="button"
              data-sound="fold"
              onClick={() => setMenuOpen((o) => !o)}
              className="btn-ink ml-1 !min-h-10 !gap-2 !px-2.5 !text-[0.9375rem] sm:!px-3"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
            >
              <svg className="menu-glyph" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
                <path className="menu-line menu-line-1" d="M4 7h16" />
                <path className="menu-line menu-line-2" d="M4 12h16" />
                <path className="menu-line menu-line-3" d="M4 17h16" />
              </svg>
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

/**
 * The mark: two books standing on a shelf and a third leaning on them. Under the pointer
 * the leaning book stands up beside the others; let go and it falls back.
 */
function Mark({ cloth }: { cloth: string }) {
  return (
    <svg viewBox="2 4 29 24" className="mark-glyph h-6 w-auto overflow-visible sm:h-[1.75rem]" style={bookStyle(cloth)} aria-hidden>
      <rect className="mark-book" x="4" y="7" width="6" height="18" />
      <rect className="mark-band" x="4" y="9.5" width="6" height="1" />
      <rect className="mark-book mark-book-2" x="11.5" y="8" width="6" height="17" />
      <rect className="mark-band mark-book-2" x="11.5" y="10.5" width="6" height="1" />
      <rect className="mark-lean" x="23.69" y="6" width="6" height="19" />
      <rect className="mark-book" x="3" y="25" width="26.5" height="2" />
    </svg>
  );
}
