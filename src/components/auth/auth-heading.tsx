/** Page title and one line on what logging in or signing up lets you do. */
export function AuthHeading({ title, intro }: { title: string; intro: string }) {
  return (
    <>
      <h1 className="type-condensed mt-8 text-5xl leading-display font-extrabold tracking-tight md:text-6xl">{title}</h1>
      <p className="mt-3 text-lg text-ink-soft">{intro}</p>
    </>
  );
}
