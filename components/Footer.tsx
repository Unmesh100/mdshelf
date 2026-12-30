import Link from "next/link";
import { REPO, SITE, SPONSOR } from "@/lib/site";
import { StretchWord } from "./StretchWord";

/** The colophon: how the books are made, and where their source lives. */
export function Footer() {
  return (
    <footer className="border-t border-line print:hidden">
      <div className="mx-auto grid max-w-[96rem] grid-cols-12 gap-x-[var(--gutter)] gap-y-10 px-[var(--gutter)] pb-[calc(2.5rem+var(--badge))] pt-14 sm:pt-20">
        <StretchWord text={SITE.name} className="spine col-span-12 -ml-[0.04em] whitespace-nowrap text-[clamp(5rem,2rem+13vw,15rem)] leading-[0.78] tracking-[-0.03em] lg:col-span-6" />
        <div className="col-span-12 sm:col-span-7 lg:col-span-4 lg:col-start-7">
          <h2 className="text-[0.9375rem] font-semibold">Colophon</h2>
          <p className="mt-3 font-read text-[1.0625rem] leading-relaxed text-fg-muted">
            Six books and four rooms for people who build software. Set in Archivo, with Literata for reading and Geist Mono for code. Bound in cobalt, teal, vermilion, burgundy, lavender and marigold cloth. The source is open, under the MIT licence.
          </p>
          <p className="mt-4 text-[0.9375rem] text-fg-muted">
            <a href="https://www.netlify.com/" target="_blank" rel="noopener" className="link inline-block bg-origin-content py-1">
              This site is powered by Netlify
            </a>
            .
          </p>
        </div>
        <ul className="col-span-12 flex flex-wrap gap-x-7 gap-y-2 text-[0.9375rem] sm:col-span-5 sm:flex-col lg:col-span-2 lg:col-start-11">
          <li>
            <Link href="/me/" className="link inline-block bg-origin-content py-1">
              Your progress
            </Link>
          </li>
          <li>
            <Link href="/pricing/" className="link inline-block bg-origin-content py-1">
              The plan
            </Link>
          </li>
          <li>
            <Link href="/#index" className="link inline-block bg-origin-content py-1">
              All chapters
            </Link>
          </li>
          <li>
            <a href={REPO.url} target="_blank" rel="noopener noreferrer" className="link inline-block bg-origin-content py-1">
              Source on GitHub
            </a>
          </li>
          <li>
            <a href={SPONSOR.url} target="_blank" rel="noopener noreferrer" className="link inline-block bg-origin-content py-1">
              Sponsor on GitHub
            </a>
          </li>
        </ul>
      </div>
    </footer>
  );
}
