"use client";

import { PrintIcon } from "@/components/icons";

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="btn print:hidden">
      <PrintIcon width={15} height={15} /> Print
    </button>
  );
}
