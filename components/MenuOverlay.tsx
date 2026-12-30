"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import type { NavBook } from "@/lib/content";
import { bookStyle, type BookStyle, count, hours } from "@/lib/format";
import { ROOMS } from "@/lib/rooms";
import { REPO, SPONSOR } from "@/lib/site";
import { AccountLinks } from "./auth/AccountButton";

/** Matches the closing animation of `.menu-panel` in globals.css. */
export const MENU_EXIT_MS = 140;

const NUDGE = ["0rem", "0.5rem", "0.125rem", "0.75rem", "0.25rem", "0.625rem"];

/** The books lying in a pile, with the places to practise beside them. The header stays above this panel. */
export function MenuOverlay({
  nav,
  open,
  mounted,
  closing,
  onClose,
}: {
  nav: NavBook[];
  open: boolean;
  mounted: boolean;
  closing: boolean;
  onClose: () => void;
}) {
  const pathname = usePathname();
  const place = pathname.split("/")[1];

  useEffect(() => {
    onClose();
  }, [pathname, onClose]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    // The page scroll is locked by usePresence via lockScroll on <html>; locking
    // <body> instead would break the sticky header whenever the page is scrolled.
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!mounted) return null;

  return (
    <div
      className="menu-panel fixed inset-0 z-[70] overflow-y-auto overscroll-contain bg-bg"
      data-state={closing ? "closing" : "open"}
      data-lenis-prevent
      role="dialog"
      aria-modal="true"
      aria-label="Menu"
    >
      <div className="grid min-h-full content-start gap-x-14 gap-y-10 px-[var(--gutter)] pb-10 pt-[calc(var(--header-h)+1.5rem)] sm:pt-[calc(var(--header-h)+2.5rem)] lg:grid-cols-[minmax(0,1fr)_24rem]">
        <nav aria-label="Books">
          <ul className="shelf">
            {nav.map((b, i) => (
              <li key={b.slug} className="bk-in" style={{ ["--i" as string]: i }}>
                <Link
                  href={`/${b.slug}/`}
                  transitionTypes={["open-book"]}
                  onClick={onClose}
                  aria-current={b.slug === place ? "true" : undefined}
                  className="bk"
                  style={{ ...bookStyle(b.accent), "--h": hours(b.minutes), "--nudge": NUDGE[i % NUDGE.length] } as BookStyle}
                >
                  <span className="bk-spine">
                    <span className="bk-title">{b.title}</span>
                    <span className="bk-note">
                      {b.slug === place ? "You are here" : <span className="max-sm:hidden">{count(b.chapters.length, "chapter")}</span>}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="board mt-0.5" aria-hidden />
        </nav>
        <div>
          <nav aria-label="Practice">
            <ul className="divide-y divide-line border-y border-line">
              {ROOMS.map((room) => (
                <li key={room.slug}>
                  <Link href={`/${room.slug}/`} onClick={onClose} aria-current={room.slug === place ? "true" : undefined} className="row-link block px-3 py-4">
                    <span className="display block text-[2.25rem] leading-none">{room.name}</span>
                    <span className="mt-2 block text-fg-muted">{room.note}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-3 sm:px-3">
            <li>
              <Link href="/" onClick={onClose} className="link">
                Home
              </Link>
            </li>
            <li>
              <Link href="/me/" onClick={onClose} className="link">
                Your progress
              </Link>
            </li>
            <li>
              <Link href="/pricing/" onClick={onClose} className="link">
                The plan
              </Link>
            </li>
            <AccountLinks onNavigate={onClose} />
            <li>
              <a href={REPO.url} target="_blank" rel="noopener noreferrer" className="link">
                GitHub
              </a>
            </li>
            <li>
              <a href={SPONSOR.url} target="_blank" rel="noopener noreferrer" className="link">
                Sponsor on GitHub
              </a>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
