import type { ReactNode } from "react";

/** Title block of one lab, path, sheet, quiz, round or animation. The section bar above leads back to the list. */
export function DetailHead({ title, facts, children }: { title: string; facts?: ReactNode; children?: ReactNode }) {
  return (
    <header data-detail-head className="mx-auto max-w-[96rem] px-5 pb-10 pt-10 sm:px-8 sm:pb-12 sm:pt-14">
      <h1 className="display max-w-[20ch] text-[clamp(2.25rem,4.8vw,4rem)]">{title}</h1>
      {children && <p className="mt-5 max-w-[42rem] text-lg leading-relaxed text-fg-muted">{children}</p>}
      {facts && <p className="mt-3 text-fg-subtle">{facts}</p>}
    </header>
  );
}

/** The column under a DetailHead. */
export const DetailBody = ({ children }: { children: ReactNode }) => <div className="mx-auto max-w-[96rem] px-5 pb-24 sm:px-8">{children}</div>;
