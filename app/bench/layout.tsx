import { BenchBar } from "@/components/bench/BenchBar";
import "../workshop/workshop.css";

export default function BenchLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <BenchBar />
      <main id="main">{children}</main>
    </>
  );
}
