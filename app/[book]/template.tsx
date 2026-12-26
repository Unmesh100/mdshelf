import { PageTurn } from "@/components/PageTurn";

/** Inside a book, the chapter rail stays while the pages turn. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <PageTurn>{children}</PageTurn>;
}
