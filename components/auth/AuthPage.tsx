import type { ReactNode } from "react";
import { books } from "@/lib/content";
import { bookStyle } from "@/lib/format";
import { PLAN } from "@/lib/site";

const HEIGHTS = ["78%", "94%", "70%", "100%", "84%", "64%"];

const POINTS = [
  { title: "One account, everywhere", body: "It says who you are and whether the plan is on it." },
  { title: "Your work stays in this browser", body: "Progress, notes and code are kept on this device, not on the account." },
  { title: "One price, paid once", body: `${PLAN.price} opens every book and every room for good.` },
];

/** The frame of the sign-in pages: the words and shelf on the left, the form on a leaf to the right. */
export function AuthPage({ title, lead, children }: { title: string; lead: ReactNode; children: ReactNode }) {
  return (
    <main
      id="main"
      className="min-h-[calc(100dvh-var(--header-h))] pb-20 pt-9 sm:pt-14"
      style={bookStyle("#2443d6")}
    >
      <div className="mx-auto grid w-full max-w-[96rem] grid-cols-12 gap-x-[var(--gutter)] gap-y-10 px-[var(--gutter)]">
        <div className="col-span-12 lg:col-span-6">
          <div>
            <p className="auth-kicker">Account</p>
            <h1 className="display mt-5 text-[length:var(--t-xl)]">{title}</h1>
            <p className="lead mt-6 max-w-[34rem]">{lead}</p>
          </div>
          <ul className="auth-points mt-9 max-w-[34rem]">
            {POINTS.map((point, i) => (
              <li key={point.title}>
                <span>{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <strong>{point.title}</strong>
                  <p>{point.body}</p>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-10 hidden max-w-[34rem] lg:block" aria-hidden="true">
            <div className="auth-spines">
              {books.map((book, i) => (
                <span key={book.slug} className="auth-spine" style={{ ...bookStyle(book.accent), height: HEIGHTS[i % HEIGHTS.length] }}>
                  <span className="auth-spine-title">{book.title}</span>
                </span>
              ))}
            </div>
            <div className="auth-board" />
          </div>
        </div>
        <div className="col-span-12 sm:max-w-[30rem] lg:col-span-5 lg:col-start-8 lg:max-w-none xl:col-span-4 xl:col-start-9">
          <div className="auth-leaf">{children}</div>
        </div>
      </div>
    </main>
  );
}
