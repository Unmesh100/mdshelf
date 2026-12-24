import { WorkshopBar } from "@/components/workshop/WorkshopBar";
import "./workshop.css";

export default function WorkshopLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <WorkshopBar />
      <main id="main">{children}</main>
    </>
  );
}
