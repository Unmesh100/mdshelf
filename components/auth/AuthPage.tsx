import type { ReactNode } from "react";

/** The frame of the sign-in pages: the title on the left, the form on the right. */
export function AuthPage({ title, lead, children }: { title: string; lead: ReactNode; children: ReactNode }) {
  return (
    <main id="main" className="min-h-[calc(100dvh-var(--header-h))] pb-24 pt-12 sm:pt-20">
      <div className="mx-auto grid w-full max-w-[96rem] grid-cols-12 gap-x-[var(--gutter)] gap-y-10 px-[var(--gutter)]">
        <div className="col-span-12 lg:col-span-6">
          <h1 className="display text-[length:var(--t-xl)]">{title}</h1>
          <p className="lead mt-6 max-w-[34rem]">{lead}</p>
        </div>
        <div className="col-span-12 max-w-[28rem] lg:col-span-4 lg:col-start-8 lg:pt-3">{children}</div>
      </div>
    </main>
  );
}
