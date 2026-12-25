import type { ReactNode } from "react";

/** Title block shared by the index pages of the Lab and the Workshop. */
export function PageHead({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <header className="mx-auto grid max-w-[96rem] gap-x-16 gap-y-5 px-5 pb-10 pt-10 sm:px-8 sm:pb-14 sm:pt-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,32rem)]">
      <h1 className="display text-[clamp(2.75rem,6vw,5.25rem)] leading-[0.97]">{title}</h1>
      <div className="lg:pt-2">
        <p className="text-lg leading-relaxed text-fg-muted">{children}</p>
        {right && <p className="mt-2 text-fg-subtle">{right}</p>}
      </div>
    </header>
  );
}
