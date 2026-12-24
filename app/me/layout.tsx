import { WorkshopBar } from "@/components/workshop/WorkshopBar";
import "../workshop/workshop.css";

export default function MeLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <WorkshopBar />
      <main id="main">{children}</main>
    </>
  );
}
