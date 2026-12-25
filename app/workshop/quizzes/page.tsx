import type { Metadata } from "next";
import Link from "next/link";
import { SplitSection, SplitSections } from "@/components/SplitSection";
import { PageHead } from "@/components/lab/PageHead";
import { QuizScore } from "@/components/workshop/QuizScore";
import { bookStyle } from "@/lib/format";
import { getBook } from "@/lib/content";
import { quizzes } from "@/lib/workshop/quizzes";

export const metadata: Metadata = {
  title: "Quizzes in the Workshop",
  description: "A quiz for every book, in practice or timed-exam mode, plus a mixed mock exam and a review of the questions you got wrong.",
};

export default function QuizzesPage() {
  const total = quizzes.reduce((n, q) => n + q.questions.length, 0);
  return (
    <>
      <PageHead title="Quizzes">
        Two questions for every chapter of every book: what breaks, which trade-off, what this code returns. Practise with instant answers, or sit a timed exam.
      </PageHead>
      <SplitSections>
        <SplitSection id="books" title="One for each book">
          <ul className="border-t border-line">
            {quizzes.map((q) => (
              <li key={q.id} style={bookStyle(getBook(q.book)?.accent ?? "")} className="border-b border-line">
                <Link href={`/workshop/quizzes/${q.id}/`} className="row-link grid grid-cols-[0.5rem_minmax(0,1fr)] gap-x-4 px-2 py-4 sm:grid-cols-[0.5rem_minmax(0,1fr)_9rem]">
                  <span className="rounded-[2px] bg-book" aria-hidden />
                  <span>
                    <span className="head block text-xl">{q.title}</span>
                    <span className="mt-1 block text-fg-muted">{q.about}</span>
                  </span>
                  <span className="text-[0.9375rem] text-fg-subtle max-sm:col-start-2 max-sm:mt-1 sm:text-right">
                    <span className="block">{q.questions.length} questions</span>
                    <QuizScore id={q.id} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </SplitSection>
        <SplitSection id="mixed" title="Across the books">
          <ul className="border-t border-line">
            {[
              { href: "/workshop/quizzes/mock/", title: "Mock exam", text: `A timed paper drawn at random from ${total} questions across the books you choose.` },
              { href: "/workshop/quizzes/review/", title: "Review mistakes", text: "Every question you have got wrong and not yet put right, in one place." },
            ].map((x) => (
              <li key={x.href} className="border-b border-line">
                <Link href={x.href} className="row-link block px-2 py-4">
                  <span className="head block text-xl">{x.title}</span>
                  <span className="mt-1 block text-fg-muted">{x.text}</span>
                </Link>
              </li>
            ))}
          </ul>
        </SplitSection>
      </SplitSections>
    </>
  );
}
