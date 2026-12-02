import type { ReactNode } from "react";

/** A plain reading page for policies: title, the date it last changed, then sections. */
export function PolicyPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <article className="mx-auto max-w-2xl px-5 py-10 md:py-16">
      <h1 className="type-condensed text-5xl leading-display font-extrabold tracking-tight">{title}</h1>
      <p className="mt-3 font-mono text-sm text-ink-soft">Last updated {updated}</p>
      <p className="mt-6 rounded-card border border-rule bg-card px-4 py-3 text-sm text-ink-soft">
        This is a draft while GearLoop is in testing. It will be reviewed before launch.
      </p>
      <div className="mt-8 space-y-8 [&_h2]:text-lg [&_h2]:font-bold [&_p]:mt-2 [&_p]:text-ink-soft [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5 [&_ul]:text-ink-soft">
        {children}
      </div>
    </article>
  );
}
