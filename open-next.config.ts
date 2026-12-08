import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Deploys the Next.js build to Cloudflare Workers. See https://opennext.js.org/cloudflare
// No incremental cache yet: R2 isn't enabled on the account. To keep prerendered pages and
// "use cache" data between requests, enable R2, add an R2 bucket binding to wrangler.jsonc and set
// incrementalCache to r2IncrementalCache (https://opennext.js.org/cloudflare/caching).
export default defineCloudflareConfig({});
