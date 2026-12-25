import Link from "next/link";
import { count } from "@/lib/format";
import { LANG_NAMES } from "@/lib/workshop/langs";
import type { Lab } from "@/lib/workshop/types";
import { chapterLink, labHref, labStepView, md } from "@/lib/workshop/view";
import { DetailBody, DetailHead } from "./DetailHead";
import { LabProgress } from "./LabProgress";
import { LabRoom } from "./LabRoom";

const KIND = { lab: "Lab", bug: "Bug hunt", project: "Project" } as const;

/** The first page of a lab: what it is, and its steps. */
export async function LabFront({ lab: l }: { lab: Lab }) {
  const total = l.steps.reduce((n, s) => n + s.tasks.length, 0);
  const chapters = (l.chapters ?? []).map(chapterLink).filter((c) => !!c);
  return (
    <>
      <DetailHead title={l.title} facts={`${KIND[l.kind]}, ${LANG_NAMES[l.lang]}, ${l.level}`} />
      <DetailBody>
        <div className="grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,40rem)_minmax(0,1fr)]">
          <div>
            <div className="prose" dangerouslySetInnerHTML={{ __html: await md(l.about) }} />
            {l.home && chapters.length > 0 && (
              <div className="mt-10 border-t border-line pt-6">
                <h2 className="head text-xl">Chapters behind it</h2>
                <ul className="mt-3 space-y-2">
                  {chapters.map((c) => (
                    <li key={c.href}>
                      <Link href={c.href} className="link">
                        {c.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <div className="lg:sticky lg:top-36 lg:self-start">
            <div className="rounded-xl bg-surface p-5 sm:p-7">
              <h2 className="head text-2xl">{count(l.steps.length, "step")}</h2>
              <div className="mt-2">
                <LabProgress lab={l.id} total={total} bar />
              </div>
              <ol className="mt-5 divide-y divide-line border-y border-line">
                {l.steps.map((s, k) => (
                  <li key={s.id}>
                    <Link href={labHref(l, s)} className="group flex items-baseline gap-4 py-3.5">
                      <span className="w-4 tabular-nums text-fg-subtle">{k + 1}</span>
                      <span className="link-of-group min-w-0 flex-1 font-semibold">{s.title}</span>
                      <LabProgress lab={l.id} step={s.id} total={s.tasks.length} />
                    </Link>
                  </li>
                ))}
              </ol>
              <Link href={labHref(l, l.steps[0])} className="btn-ink mt-6">
                Start with step 1
              </Link>
            </div>
          </div>
        </div>
      </DetailBody>
    </>
  );
}

/** One step of a lab, in its room. */
export async function LabStepRoom({ lab: l, index }: { lab: Lab; index: number }) {
  const info = { id: l.id, title: l.title, kind: l.kind, lang: l.lang, setup: l.setup, packages: l.packages, home: l.home, steps: l.steps.map((s) => ({ id: s.id, title: s.title })) };
  return <LabRoom lab={info} step={await labStepView(l.steps[index])} index={index} />;
}
