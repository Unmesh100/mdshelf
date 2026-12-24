import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "@/components/icons";
import { PageHead } from "@/components/lab/PageHead";
import { QuizScore } from "@/components/workshop/QuizScore";
import { getBook } from "@/lib/content";
import { quizzes } from "@/lib/workshop/quizzes";

export const metadata: Metadata = {
  title: "Quizzes — The Workshop",
  description: "A quiz for every book, in practice or timed-exam mode, plus a mixed mock exam and a review of the questions you got wrong.",
};

export default function QuizzesPage() {
  const total = quizzes.reduce((n, q) => n + q.questions.length, 0);
  return (
    <>
      <PageHead label="(Quizzes)" title={<>Check what <em>stuck.</em></>}>
        Two questions for every chapter of every book: what breaks, which trade-off, what this code returns. Practise with instant answers, or sit a timed exam.
      </PageHead>
      <section className="mx-auto grid max-w-[100rem] gap-4 px-5 sm:px-8 md:grid-cols-2">
        <Link href="/workshop/quizzes/mock/" className="group rounded-2xl bg-ink p-7 text-on-ink transition-opacity hover:opacity-95">
          <p className="label opacity-70">Mixed</p>
          <p className="display mt-3 text-[2rem]">Mock exam</p>
          <p className="mt-2 max-w-md opacity-80">A timed paper drawn at random from {total} questions across the books you choose.</p>
          <ArrowRight className="mt-6 size-5 transition-transform group-hover:translate-x-1" />
        </Link>
        <Link href="/workshop/quizzes/review/" className="group rounded-2xl border border-line-strong p-7 transition-colors hover:bg-surface">
          <p className="label text-fg-subtle">Yours</p>
          <p className="display mt-3 text-[2rem]">Review mistakes</p>
          <p className="mt-2 max-w-md text-fg-muted">Every question you have got wrong and not yet put right, in one place.</p>
          <ArrowRight className="mt-6 size-5 transition-transform group-hover:translate-x-1" />
        </Link>
      </section>
      <section className="mx-auto max-w-[100rem] px-5 pb-24 pt-14 sm:px-8">
        <ol className="divide-y divide-line border-y border-line">
          {quizzes.map((q) => {
            const book = getBook(q.book);
            return (
              <li key={q.id}>
                <Link href={`/workshop/quizzes/${q.id}/`} className="group grid gap-x-8 gap-y-1 py-5 transition-colors hover:bg-surface sm:grid-cols-[minmax(0,1fr)_9rem_8rem] sm:items-center sm:px-2">
                  <span>
                    <span className="flex items-center gap-3 text-lg font-medium group-hover:underline">
                      <span className="size-2.5 shrink-0 rounded-full" style={{ background: book?.accent }} aria-hidden />
                      {q.title}
                    </span>
                    <span className="mt-1 block text-[0.92rem] text-fg-muted">{q.about}</span>
                  </span>
                  <span className="text-[0.88rem] text-fg-subtle">{q.questions.length} questions</span>
                  <QuizScore id={q.id} />
                </Link>
              </li>
            );
          })}
        </ol>
      </section>
    </>
  );
}
