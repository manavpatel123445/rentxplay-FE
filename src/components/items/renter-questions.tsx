import { JsonLd } from "@/components/seo/json-ld";
import { cn } from "@/lib/cn";
import type { Faq } from "@/lib/faq";

/**
 * Renters' questions as native <details> (opens with keyboard and screen readers, no JavaScript),
 * plus the same text as FAQPage structured data. `compact`: the item page's smaller heading.
 */
export function RenterQuestions({ faqs, compact }: { faqs: Faq[]; compact?: boolean }) {
  return (
    <section aria-labelledby="questions" className={compact ? "mt-8" : "mt-14 border-t border-rule pt-10"}>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map((faq) => ({
            "@type": "Question",
            name: faq.question,
            acceptedAnswer: { "@type": "Answer", text: faq.answer },
          })),
        }}
      />
      <h2 id="questions" className={compact ? "text-lg font-bold" : "type-semi text-3xl font-extrabold"}>
        Questions renters ask
      </h2>
      <div className={cn("divide-y divide-rule border-y border-rule", compact ? "mt-3" : "mt-6 max-w-3xl")}>
        {faqs.map((faq) => (
          <details key={faq.id} className="group">
            <summary className="flex cursor-pointer list-none items-start justify-between gap-4 py-4 font-semibold hover:text-action [&::-webkit-details-marker]:hidden">
              {faq.question}
              <span aria-hidden className="type-price shrink-0 text-ink-soft">
                <span className="group-open:hidden">+</span>
                <span className="hidden group-open:inline">−</span>
              </span>
            </summary>
            <p className="max-w-prose pb-4 text-sm text-ink-soft">{faq.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
