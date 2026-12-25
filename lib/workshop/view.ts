import { getBook, getChapters, getImageDir } from "@/lib/content";
import { renderMarkdown } from "@/lib/markdown";
import type { Interview, InterviewView, Lab, LabStep, LabStepView, Problem, ProblemView, Quiz, QuizView } from "./types";

const BOOK = "problem-patterns";

/** Render a problem's markdown on the server and drop its hidden tests from the page. */
export async function problemView(p: Problem): Promise<ProblemView> {
  const opts = { book: BOOK, imageDir: getImageDir(BOOK) };
  const [statement, explanation] = await Promise.all([renderMarkdown(p.statement, opts), renderMarkdown(p.explanation, opts)]);
  const { statement: _s, explanation: _e, tests, ...rest } = p;
  return { ...rest, statementHtml: statement.html, explanationHtml: explanation.html, testCount: tests.length };
}

/** The Problem Patterns chapter a problem practises, for linking back to the book. */
export function patternChapter(slug: string): { title: string; number: number; href: string } | undefined {
  const c = getChapters(BOOK).find((ch) => ch.slug === slug);
  return c && { title: c.title, number: c.number, href: `/${BOOK}/${c.slug}/` };
}

/** Markdown for one short field. Single paragraphs lose their <p> so options can sit inside buttons. */
async function inline(md: string, book: string): Promise<string> {
  const { html } = await renderMarkdown(md, { book, imageDir: getImageDir(book) });
  const one = html.trim().match(/^<p>([\s\S]*)<\/p>$/);
  return one && !one[1].includes("<p>") ? one[1] : html;
}

/** The questions of a Bench lesson, with their markdown rendered. */
export const questionsView = (qs: { id: string; q: string; options: string[]; answer: number; explain: string }[]) =>
  Promise.all(qs.map(async (x) => ({ ...x, q: await inline(x.q, BOOK), options: await Promise.all(x.options.map((o) => inline(o, BOOK))), explain: await inline(x.explain, BOOK) })));

/** Render a quiz's markdown on the server and attach chapter titles and links. */
export async function quizView(q: Quiz): Promise<QuizView> {
  const chapters = getChapters(q.book);
  const book = getBook(q.book);
  const questions = await Promise.all(
    q.questions.map(async (x) => {
      const ch = chapters.find((c) => c.slug === x.see);
      return {
        ...x,
        q: await inline(x.q, q.book),
        options: await Promise.all(x.options.map((o) => inline(o, q.book))),
        explain: await inline(x.explain, q.book),
        seeTitle: ch ? `${book?.short ?? ""} ${ch.number}: ${ch.title}` : x.see,
        seeHref: ch ? `/${q.book}/${ch.slug}/` : `/${q.book}/`,
      };
    }),
  );
  return { ...q, questions };
}

/** Markdown rendered for the site's own pages (labs, interviews); images are not used there. */
export async function md(source: string): Promise<string> {
  return (await renderMarkdown(source, { book: BOOK, imageDir: getImageDir(BOOK) })).html;
}

/** Render one lab step's markdown on the server. Hidden checks stay in the page, since the browser runs them. */
export async function labStepView(step: LabStep): Promise<LabStepView> {
  const [bodyHtml, tasks] = await Promise.all([md(step.body), Promise.all(step.tasks.map(async (t) => ({ ...t, bodyHtml: await md(t.body) })))]);
  const { body: _b, tasks: _t, ...rest } = step;
  return { ...rest, bodyHtml, tasks: tasks.map(({ body: _x, ...t }) => t) };
}

export const labHref = (lab: Pick<Lab, "id" | "home">, step?: { id: string }) => `${lab.home ?? "/workshop/labs/"}${lab.id}/${step ? `${step.id}/` : ""}`;

/** A chapter named as "book/chapter", with its title and link. */
export function chapterLink(ref: string): { title: string; href: string } | undefined {
  const [book, slug] = ref.split("/");
  const b = getBook(book);
  const c = b && getChapters(book).find((x) => x.slug === slug);
  return b && c ? { title: `${b.short} ${c.number}: ${c.title}`, href: `/${book}/${c.slug}/` } : undefined;
}

/** Render an interview's markdown on the server and resolve its chapter links. */
export async function interviewView(i: Interview): Promise<InterviewView> {
  const { brief, beats, review, ...rest } = i;
  const renderedBeats = beats && (await Promise.all(beats.map(async ({ prompt, model, ...b }) => ({ ...b, promptHtml: await md(prompt), modelHtml: await md(model) }))));
  let renderedReview: InterviewView["review"];
  if (review) {
    const { description, ...r } = review;
    renderedReview = { ...r, descriptionHtml: await md(description) };
  }
  return {
    ...rest,
    briefHtml: await md(brief),
    beats: renderedBeats,
    review: renderedReview,
    chapterLinks: i.chapters.map(chapterLink).filter((x): x is { title: string; href: string } => !!x),
  };
}
