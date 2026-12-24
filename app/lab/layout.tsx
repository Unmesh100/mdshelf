import { LabBar } from "@/components/lab/LabBar";
import { lessons } from "@/lib/lab/catalog";
import "./lab.css";

export default function LabLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <LabBar total={lessons.length} />
      <main id="main">{children}</main>
    </>
  );
}
