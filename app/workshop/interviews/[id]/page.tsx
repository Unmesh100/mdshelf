import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { InterviewRoom } from "@/components/workshop/InterviewRoom";
import { getInterview, interviews, KIND_NAMES } from "@/lib/workshop/interviews";
import { getProblem } from "@/lib/workshop/problems";
import { interviewView, problemView } from "@/lib/workshop/view";

type Props = { params: Promise<{ id: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return interviews.map((i) => ({ id: i.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const i = getInterview(id);
  return i ? { title: `${i.title} — The Workshop`, description: i.summary } : {};
}

export default async function InterviewPage({ params }: Props) {
  const { id } = await params;
  const i = getInterview(id);
  if (!i) notFound();
  const p = i.coding ? getProblem(i.coding.problem) : undefined;
  if (i.coding && !p) notFound();
  return (
    <>
      <div className="mx-auto max-w-[100rem] px-5 pb-8 pt-10 sm:px-8 sm:pt-14">
        <p className="label text-fg-subtle">
          <Link href="/workshop/interviews/" className="hover:text-fg">
            Interviews
          </Link>{" "}
          · {KIND_NAMES[i.kind]} · {i.level}
        </p>
        <h1 className="display mt-5 max-w-4xl text-[clamp(2.2rem,5vw,4rem)]">{i.title}</h1>
      </div>
      <InterviewRoom interview={await interviewView(i)} problem={p ? await problemView(p) : undefined} />
    </>
  );
}
