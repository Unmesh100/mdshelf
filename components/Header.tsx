"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { NavBook } from "@/lib/content";
import { OPEN_MENU_EVENT } from "@/lib/format";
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
      <header className={`sticky top-0 h-[var(--header-h)] border-b border-line bg-bg ${mounted ? "z-[75]" : "z-40"}`}>
        <div className="flex h-full items-center gap-7 px-5 sm:px-8">
          <Link href="/" className="display -my-3 py-3 text-[1.375rem] leading-none" aria-label={`${SITE.name}, home`}>
            {SITE.name}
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
              className="ml-1 flex h-10 items-center gap-2 rounded-[7px] bg-ink px-3 text-[0.9375rem] font-semibold text-on-ink"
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
