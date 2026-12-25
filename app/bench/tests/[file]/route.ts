import { benchProblems } from "@/lib/bench/content";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return benchProblems().map((p) => ({ file: `${p.id}.json` }));
}

/** The hidden tests of one Bench problem, fetched on Submit so that the page stays small. */
export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  return Response.json(benchProblems().find((p) => `${p.id}.json` === file)?.tests ?? []);
}
