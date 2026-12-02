This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Configuration

Copy `.env.example` to `.env.local` and fill it in. The web app is a backend-for-frontend: Server
Actions and the proxy (`src/proxy.ts`) call the RentXPlay API, and the browser only ever holds
httpOnly session cookies, never a token.

| Variable | Where | What |
| --- | --- | --- |
| `API_URL` | server | API base URL, e.g. `http://localhost:4000/api/v1`. Required in production. |
| `WEB_PROXY_SECRET` | server | Same value as the API's `WEB_PROXY_SECRET` (32+ random characters). Lets the API rate-limit each visitor by their own IP, and makes it require the Google nonce. |
| `CLIENT_IP_HEADER` / `TRUSTED_PROXY_COUNT` | server | Where the visitor's IP comes from: a header only the platform sets (e.g. `cf-connecting-ip`), or the Nth entry from the right of `x-forwarded-for` (default 1). Set to match your hosting, or visitors can pick their own rate-limit IP. |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | browser | Web OAuth client id for "Continue with Google". Leave empty to hide the button. |

To run against a local API: in `GearLoop-BE`, set `WEB_PROXY_SECRET` and `GOOGLE_CLIENT_IDS` in its
`.env` and run `npm run dev` (port 4000); then `npm run dev` here.

### Setting up Continue with Google

Google Identity Services runs in popup mode (with FedCM), so no redirect URI is needed.

1. In [Google Cloud Console](https://console.cloud.google.com/apis/credentials), pick or create the
   project, then set up the **OAuth consent screen**: app name (RentXPlay), support email, logo,
   the home page, privacy policy and terms of service URLs, and the authorised domain `rentxplay.in`.
   Scopes: only `openid`, `email` and `profile`. Publish the app when you go live.
2. **Create credentials → OAuth client ID → Web application.** Under **Authorized JavaScript
   origins** add `http://localhost:3000`, `http://localhost`, your staging origin and
   `https://rentxplay.in`. Leave **Authorized redirect URIs** empty.
3. Put the client id in `NEXT_PUBLIC_GOOGLE_CLIENT_ID` here, and add the same id to the API's
   `GOOGLE_CLIENT_IDS` (comma-separated with the Android and iOS ids).

The CSP in `next.config.ts` allows `https://accounts.google.com/gsi/` in `connect-src` and
`frame-src`; keep `Referrer-Policy: strict-origin-when-cross-origin`, as Google checks the origin.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
