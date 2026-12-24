import type { ReactNode } from "react";

/** Title block shared by the Lab's index pages. */
export function PageHead({ label, title, children, right }: { label: string; title: ReactNode; children: ReactNode; right?: ReactNode }) {
  return (
    <header className="mx-auto max-w-[100rem] px-5 pb-14 pt-10 sm:px-8 sm:pb-20 sm:pt-16">
      <div className="label fade-up flex justify-between gap-6 text-fg-subtle">
        <span>{label}</span>
        {right}
      </div>
      <h1 className="display mt-8 text-[clamp(3.2rem,9vw,7.5rem)]">
        <span className="line-mask">
          <span>{title}</span>
        </span>
      </h1>
      <p className="fade-up mt-8 max-w-xl text-lg leading-relaxed text-fg-muted text-pretty" style={{ ["--d" as string]: 2 }}>
        {children}
      </p>
    </header>
  );
}
