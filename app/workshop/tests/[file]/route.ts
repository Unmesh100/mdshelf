import { problems } from "@/lib/workshop/problems";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return problems.map((p) => ({ file: `${p.id}.json` }));
}

/**
 * The hidden tests of one problem, as a static JSON file fetched on Submit, so
 * the page itself stays small. They are hidden only in the sense of not being
 * shown: this is a practice site, and anyone can read the file.
 */
export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const problem = problems.find((p) => `${p.id}.json` === file);
  return Response.json(problem ? problem.tests : []);
}
