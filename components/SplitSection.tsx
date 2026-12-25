import type { ReactNode } from "react";

/** A heading that stays in view on the left while its list scrolls by on the right. */
export function SplitSection({ id, title, about, children }: { id: string; title: string; about?: ReactNode; children: ReactNode }) {
  return (
    <section className="grid gap-x-14 gap-y-5 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]" aria-labelledby={id}>
      <div className="lg:sticky lg:top-36 lg:self-start">
        <h2 id={id} className="display text-[clamp(1.75rem,3vw,2.5rem)]">
          {title}
        </h2>
        {about && <div className="mt-3 max-w-[24rem] text-lg text-fg-muted">{about}</div>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

/** The column that holds a page's split sections. */
export const SplitSections = ({ children }: { children: ReactNode }) => (
  <div className="mx-auto max-w-[96rem] space-y-14 border-t border-line px-5 py-14 sm:space-y-20 sm:px-8 sm:py-20">{children}</div>
);
