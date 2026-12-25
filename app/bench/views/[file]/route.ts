import { benchProblems } from "@/lib/bench/content";
import { problemView } from "@/lib/workshop/view";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return benchProblems().map((p) => ({ file: `${p.id}.json` }));
}

/** One Bench problem ready to show, for timed sets, which only know in the browser which problems they need. */
export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const p = benchProblems().find((x) => `${x.id}.json` === file);
  return Response.json(p ? await problemView(p) : null);
}
