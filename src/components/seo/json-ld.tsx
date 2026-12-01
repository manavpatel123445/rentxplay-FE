import { serializeJsonLd } from "@/lib/seo";

/**
 * Structured data for search engines (schema.org). Rendered on the server into the HTML, so
 * crawlers read it without running JavaScript. The payload is escaped by serializeJsonLd.
 */
export function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />;
}
