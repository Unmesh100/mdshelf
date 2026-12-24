"use client";

import { PrintIcon } from "@/components/icons";
import { PILL_BUTTON } from "./PlayerFrame";

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className={`${PILL_BUTTON} print:hidden`}>
      <PrintIcon width={15} height={15} /> Print
    </button>
  );
}
