"use client";

import Link from "next/link";
import { SectionBar } from "@/components/SectionBar";
import { useProgress } from "@/lib/lab/progress";

const TABS = [
  { href: "/lab/", label: "Learn", match: /^\/lab\/(learn\/.*)?$/ },
  { href: "/lab/practice/", label: "Practice", match: /^\/lab\/practice\// },
  { href: "/lab/blueprints/", label: "Blueprints", match: /^\/lab\/blueprints\// },
  { href: "/lab/cheatsheets/", label: "Cheatsheets", match: /^\/lab\/cheatsheets\// },
];

/** The Lab's own navigation. */
export function LabBar({ total }: { total: number }) {
  const { lessons } = useProgress();
  const done = Object.values(lessons).filter((l) => l.done).length;
  return (
    <SectionBar name="The Lab" tabs={TABS} data-lab-bar>
      <Link href="/lab/#course" className="bar-link hidden shrink-0 tabular-nums md:flex">
        {done} of {total} lessons done
      </Link>
    </SectionBar>
  );
}
