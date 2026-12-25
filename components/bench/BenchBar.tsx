"use client";

import Link from "next/link";
import { SectionBar } from "@/components/SectionBar";

const TABS = [
  { href: "/bench/", label: "Overview", match: /^\/bench\/$/ },
  { href: "/bench/problems/", label: "Problems", match: /^\/bench\/problems\// },
  { href: "/bench/lessons/", label: "Lessons", match: /^\/bench\/lessons\// },
  { href: "/bench/papers/", label: "Papers", match: /^\/bench\/papers\// },
  { href: "/bench/data/", label: "Data labs", match: /^\/bench\/data\// },
  { href: "/bench/projects/", label: "Projects", match: /^\/bench\/projects\// },
  { href: "/bench/arena/", label: "Arena", match: /^\/bench\/arena\// },
  { href: "/bench/sets/", label: "Timed sets", match: /^\/bench\/sets\// },
  { href: "/bench/plans/", label: "Plans", match: /^\/bench\/plans\// },
];

/** The Bench's own navigation. */
export function BenchBar() {
  return (
    <SectionBar name="The Bench" tabs={TABS}>
      <Link href="/me/" className="bar-link hidden shrink-0 xl:flex">
        Your progress
      </Link>
    </SectionBar>
  );
}
