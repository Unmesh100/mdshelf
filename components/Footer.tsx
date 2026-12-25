import Link from "next/link";
import { REPO, SITE } from "@/lib/site";

export function Footer() {
  return (
    <footer className="border-t border-line print:hidden">
      <div className="mx-auto flex max-w-[96rem] flex-wrap items-baseline justify-between gap-x-10 gap-y-4 px-5 pb-[calc(2.5rem+var(--badge))] pt-10 sm:px-8">
        <p className="text-fg-muted">
          {SITE.name} is free and open source, under the MIT licence.{" "}
          <a href="https://www.netlify.com/" target="_blank" rel="noopener" className="link">
            This site is powered by Netlify
          </a>
          .
        </p>
        <ul className="flex flex-wrap gap-x-7 gap-y-2">
          <li>
            <Link href="/me/" className="link">
              Your progress
            </Link>
          </li>
          <li>
            <a href={REPO.url} target="_blank" rel="noopener noreferrer" className="link">
              Source on GitHub
            </a>
          </li>
        </ul>
      </div>
    </footer>
  );
}
