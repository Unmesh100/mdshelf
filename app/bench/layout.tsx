import { BenchBar } from "@/components/bench/BenchBar";
import "katex/dist/katex.min.css";
import "../workshop/workshop.css";

export default function BenchLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <BenchBar />
      <main id="main">{children}</main>
    </>
  );
}
