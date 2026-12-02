@AGENTS.md

# GearLoop web (GearLoop-FE)

Peer-to-peer gadget rental marketplace (cameras, consoles, drones…) launching in Ahmedabad. This repo (`/Users/yudizsolutionsltd/GearLoop-FE`) is the **main frontend for the whole project** — all web UI work happens here, not in HeartMirror-FE (an unrelated Flutter app). The API (Node.js + Express + TypeScript, PostgreSQL on Supabase) lives in GearLoop-BE; auth goes through it, listings still come from `src/lib/mock-data.ts`.

Read before larger changes: `docs/01-PRD.md` (requirements, business rules), `docs/02-user-flows-and-wireframes.md` (screens S01–S23), `docs/03-system-architecture-HLD.md`, `docs/GLOSSARY.md`, `docs/adr/`.

## Commands

```bash
npm run dev      # http://localhost:3000
npm run lint
npx tsc --noEmit
npm run build    # also validates Cache Components rules
```

Run lint + `tsc` before saying a change is done; run `build` after touching routes, `params`, `searchParams` or caching.

CI (`.github/workflows/ci.yml`) runs `next typegen`, lint, `tsc` and `build` on every push to dev, staging and main and on every pull request, with the Node version in `.nvmrc`.

## Stack and Next.js 16 rules

- Next.js 16 App Router, React 19, TypeScript strict, Tailwind CSS 4 (tokens in `src/app/globals.css` `@theme`, no `tailwind.config`).
- `cacheComponents` and `partialPrefetching` are on. Any component that awaits `params`, `searchParams`, `cookies()` or `headers()` must sit inside `<Suspense>` with a skeleton fallback (see `src/app/search/page.tsx`, `src/app/items/[id]/page.tsx`).
- Dynamic routes need `generateStaticParams` returning at least one param.
- `PageProps<'/route'>` and `LayoutProps<'/route'>` are global types — no import.
- Check `node_modules/next/dist/docs/` before using an API you are unsure of; this Next.js differs from older versions.

## Layout

```
src/app/            routes: Home, /search, /items/[id], /account, (auth)/login + /signup,
                    error.tsx, global-error.tsx, not-found.tsx, /bookings (empty state), /lend (owner photo guide)
src/components/ui/  generic pieces (Button, Badge, icons)
src/components/<feature>/  feature components (home, items, search, auth, layout, motion)
src/lib/            types, mock data, pricing rules, dates, formatting
src/lib/auth/       validate.ts (pure rules), session.ts (getSession via API), cookies.ts, actions.ts (server actions)
src/lib/api/        client.ts: the only way the server calls the API
src/lib/data/       Data Access Layer: cached ("use cache" + cacheTag) reads; pages get items only from here
docs/               PRD, flows, HLD, glossary, ADRs
```

- **Auth uses the RentXPlay API** (backend-for-frontend): Server Actions in `src/lib/auth/actions.ts` and `src/proxy.ts` call it through `src/lib/api/client.ts` (adds `X-Web-Proxy-Key` + `X-Client-IP`, retries 503 SERVER_BUSY, refreshes on TOKEN_EXPIRED with one shared refresh per token). Tokens live only in httpOnly cookies (`src/lib/auth/cookies.ts`); never pass them to client components. `getSession()` (React `cache()`, GET /me) is read only inside `<Suspense>` and never refreshes; `src/proxy.ts` refreshes before pages render. Env: `API_URL`, `WEB_PROXY_SECRET`, `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (see README). To share the dev server through a Cloudflare quick tunnel, start it with `DEV_TUNNEL_HOST=<name>.trycloudflare.com`.
- Pages read listings through `src/lib/data/items.ts` (`listItems`, `getItem`, `searchItems`), never `mock-data.ts` directly. When the API lands, only that file changes to `fetch()`; after a booking or listing change, call `updateTag(itemTag(id))`.
- SEO: per-item `generateMetadata`, `items/[id]/opengraph-image.tsx`, `sitemap.ts`, `robots.ts`. Set `SITE_URL` in production so share and canonical links are absolute.
- Animation uses `motion/react`; `MotionProvider` in the root layout respects reduced motion.

- Server Components by default; add `"use client"` only for state or browser APIs (e.g. `booking-panel.tsx`, `nav-links.tsx`).
- Import with `@/…`. Join classes with `cn()` from `src/lib/cn.ts`.

## Business rules live in one place

`src/lib/pricing.ts` mirrors the PRD: rental days = return − pickup, tier rate (1 / 3+ / 7+ days), 10% service fee, delivery fee, refundable deposit. Never compute prices inside components; change the rule there and in the PRD together. The API will become the source of truth — keep these functions pure so they can move.

## Design system

The direction is a **rental counter**: tags, tickets and receipts on manila card stock. Keep it consistent:
- Colours only from the tokens in `src/app/globals.css` (CSS variables): `paper` #F6F1E7, `card` #FFFDF8, `plate`, `ink` #1C1A17, `ink-soft` #6B6358, `rule` #D9CFBD, `tag` #F5B700 (kite yellow — the one loud element per page), `action` #0E5E4E, `booked` #C8402F, `ok` #2F7D4F, plus their `-wash` tints. Small text in red or green uses `booked-ink` / `ok-ink` (the base colours are under 4.5:1 on paper). No raw hex in components; share cards (next/og can't read CSS variables) use `src/lib/tokens.ts`, kept in step with `globals.css`.
- Fonts (set in `src/app/layout.tsx`): Archivo for headings (`.type-condensed`, `.type-semi`), IBM Plex Sans for body, IBM Plex Mono (`.type-price`, `font-mono`) for prices, dates and tag codes such as GL-0421.
- Shapes: `.tag-v` / `.tag-h` + `.tag-hole`, `.perforated` dividers.
- Corners: three only. `rounded-card` (2px) for cards, tags, panels, notes and images; `rounded-input` (8px) for text fields and the search bar; `rounded-full` for buttons, chips and dots. Tailwind's default radius scale is switched off in `globals.css`, so `rounded-xl` etc. render square.
- Avoid: gradient washes, card drop shadows, "A · B · C" meta strings, all-caps labels, decorative motion. Animate with `motion/react` only where it explains something (hero tag swing, search panel, first-time reveals), and respect `prefers-reduced-motion`.
- Every screen needs visible focus, loading, empty and error states (see the screen-states table in docs/02).

## Copy

Plain, active, sentence case. Prices as `formatINR()` (₹1,200). Name actions by what happens ("Request booking", "Pay ₹6,420").

## Data and safety

Demo data only: fictional owners, Razorpay **test** mode, no real ID documents. Never commit `.env*` or keys. Commit only when asked; Conventional Commits (`feat(search): …`).
