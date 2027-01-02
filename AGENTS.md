Mosaic is a SaaS platform that automatically generates Open Graph (OG) images for websites using screenshots. The application allows users to add their websites and automatically create beautiful social media preview images by taking screenshots of their web pages.

### Core Technologies

- **Framework**: TanStack Start with TanStack Router, Vite, and React 19 TypeScript
- **Runtime**: Bun (package manager and runtime)
- **Styling**: Plain CSS in `src/styles/`, no framework
- **Database**: Cloudflare D1 (SQLite), accessed via `env.DB` binding
- **Storage**: Cloudflare R2 for OG images, accessed via `env.OG_BUCKET` binding
- **Screenshots**: Cloudflare Browser Run via the `env.BROWSER` binding (`quickAction`), Kitesurf engine
- **Authentication**: Better Auth in the Worker (`src/server/auth.ts`): six-digit codes by email through Cloudflare Email Sending (`env.EMAIL`), accounts and sessions in D1. No passwords or social logins
- **Analytics**: Workers Analytics Engine via `env.OG_ANALYTICS`, read back for the dashboard through the Analytics SQL binding `env.ANALYTICS_SQL`; `src/server/analytics.ts` owns both sides. Dev never queries it, so the dashboard shows traffic as unavailable there
- **Deployment Runtime**: Cloudflare Workers via Wrangler
- Build command: `bun run build`
- Development command: `bun run dev` (runs `vite dev` with Cloudflare plugin providing local D1/R2)
- Linting command: `bun run lint` (Oxlint, auto-fixes including unused imports)
- Formatting: `bun run format` (check only: `bun run format:check`)
- Apply local DB migrations: `bun run db:migrate:local`, then `bun run db:seed:local` to register `example.com` for `/use`
- Regenerate binding types after editing `wrangler.jsonc`: `bun run cf-typegen`

## Testing

Run `bun run check` before pushing. It runs everything CI (`.github/workflows/ci.yml`) runs in three parallel stages (`scripts/run-parallel.ts`): `check:fast` with `build`, then integration with e2e, then visual. It takes about two minutes. `bun run check:fast` runs only the lint, format, type, and unit steps, in parallel (about 4–9 seconds). `bun run typecheck` uses the TypeScript 7 preview (`tsgo`), the only type checker. The type checker keeps a cache in `node_modules/.cache/`, which CI restores; Oxlint and oxfmt need none. Stop any dev server on port 3000 first: with `CI=1`, Playwright won't reuse it.

- `bun run lint:check`, `bun run format:check`, `bun run typecheck`, `bun run cf-typegen:check`
- `bun run test` — Bun unit tests, colocated in `src/` as `*.test.ts(x)`. A preload (`src/testing/worker-runtime.ts`) stands in for `cloudflare:workers` and the Cache API: tests set the bindings they use on `testEnv`. `createTestD1()` (`src/testing/d1.ts`) gives a D1 over bun:sqlite with every migration applied, so server code is tested against its real SQL rather than mocked modules.
- `bun run build && bun run test:integration` — the built Worker in workerd with local D1/R2, via wrangler's test harness under `node --test` (`tests/integration/`). Bun's fetch shim is incompatible with the harness, so these don't run under `bun test`. Browser Run is stripped there, so every screenshot fails like an outage; the harness can't override the `BROWSER` binding. The remote-only `ANALYTICS_SQL` binding is removed there too. Tests share one Worker: D1 and R2 are emptied before each test, but the Cache API isn't, so a test that caches a response (`/i`, `/use`, signed-out HTML) uses a key, hostname (`testHost()`), or path no other test requests.
- `bun run test:e2e` — Playwright against `bun run dev` (`e2e/`). Signed-in specs sign in through the real form with `addUser` and `signIn` (`e2e/sign-in.ts`), which work out the code from its hash in local D1. Each adds its own account and sites, so they work against any local D1 state. Specs run in parallel (two workers in CI), so a spec must not depend on another's state, and waits for hydration need room for a cold dev server. CI runs this job on the host runner with a cached Playwright Chromium.
- `bun run test:visual` — pixel baselines for the signed-out pages and the dashboard (`e2e/visual.spec.ts`, images in `e2e/__screenshots__/`). `scripts/visual-test.sh` runs them in the pinned `mcr.microsoft.com/playwright` image (keep its tag in step with `@playwright/test`), with placeholder values and strict comparison. `e2e/global-setup.ts` opens each page in `e2e/visual-pages.ts` once before the specs run in parallel, so add new visual pages there. Requests to other hosts are stubbed (images become grey squares), so third-party assets can't make results differ between machines. It needs Docker on a Linux host; in cloud sessions it starts `dockerd` itself, and the first run pulls the image (about a minute). After an intended UI change run `bun run test:visual:update`, look at the changed PNGs, and commit them with the change. On failure, the diffs are in `test-results/`.

## Local, cloud, and CI environments

- Remote bindings are opt-in and dev-only (`shouldUseRemoteBindings()` in `vite.config.ts`); `vite build` never uses them. In dev they turn on only when `CLOUDFLARE_API_TOKEN` is set or `MOSAIC_REMOTE_BINDINGS=1`, never in Workers Builds; `MOSAIC_REMOTE_BINDINGS=0` forces them off. A `wrangler login` alone is not detected.
- The account's workers.dev subdomain is behind Cloudflare Access, so the remote proxy also needs `CLOUDFLARE_ACCESS_CLIENT_ID` and `CLOUDFLARE_ACCESS_CLIENT_SECRET` (an Access service token). Without them `bun run dev` fails with "Failed to start the remote proxy session"; restart with `MOSAIC_REMOTE_BINDINGS=0`.
- Pages are rendered by the Worker; nothing is prerendered. Production builds keep signed-out HTML for `/`, `/help/*`, and `/legal` in the colo's Cache API for a day per build (`src/lib/page-cache.ts`, `X-Mosaic-Cache: HIT|MISS`); a session cookie or non-tracking query parameter skips it. HTML responses carry a `Link` preload header for the stylesheet and font, which Cloudflare turns into 103 Early Hints when the zone enables them. Dev never uses it. `/sitemap.xml` lists the content pages from `src/content` (`src/routes/sitemap[.]xml.ts`), and a unit test in `src/lib/content-plugin.test.ts` checks the content's internal links. `src/start.ts` answers Markdown and JSON requests for content pages. Static files in `public/` (including `llms.txt` and the `_redirects` file for old `/blog` URLs) are served before the Worker runs; `_redirects` applies in builds, `vite preview`, and production, but not in `bun run dev`.
- `/use` and `/i/*` answer in the Worker entry, `src/server.ts` (`main` in `wrangler.jsonc`), before TanStack Start's middleware and the router; everything else goes to Start. The entry adds their CORS headers; security headers for both paths come from `src/lib/security-headers.ts`.
- Screenshots block tracker, chat-widget, and cookie-consent hosts (`src/server/blocked-requests.ts`) and hide self-hosted consent banners with CSS (`src/server/consent-banners.ts`).
- OG images get a new versioned R2 key per screenshot (`src/server/image-store.ts`), so `/i/<key>` is immutable and edge-cached, and an old key redirects to the current one. `/use` serves an expired image at once and regenerates it with `waitUntil`; adding a site warms its home page image the same way. The colo's Cache API remembers a fresh `/use` answer for up to 5 minutes (never past `expires_at`) and an unregistered hostname for 30 seconds. Requests that find a first image already being generated wait up to 20 seconds for it. "Regenerate images" on the dashboard (`regenerateSite` in `src/server/generation.ts`) marks every image of a hostname expired, for every user who saved it, so each page refreshes on its next `/use` request while the old image serves. "Regenerate" on one image (`regeneratePage`) marks that page expired and screenshots it right away through `generateImage()`, counted against the user's budget (`userClientKey`), so the old image serves until the new one is stored. D1's primary is in APAC, so generation batches its writes (`src/server/image-store.ts`, `src/server/generation-usage.ts`); keep new writes on that path in an existing batch.
- Smart Placement stays off: it would move the whole Worker toward the D1 primary and slow the replica reads and Cache API hits that serve most traffic.
- Only `BROWSER` and `ANALYTICS_SQL` are remote, and dev never calls `ANALYTICS_SQL`; D1 and R2 always use local state in `.wrangler/`, so development never writes to production storage.
- Without remote bindings, Miniflare runs `quickAction()` itself in a Chrome it downloads, and passes `HTTPS_PROXY` through to it. It rejects `browser: "kitesurf"`, so `vite.config.ts` sets `import.meta.env.MOSAIC_LOCAL_BROWSER_RUN` there and `takeScreenshot()` leaves the engine option out. Local Chrome needs `CI=1` when running as root (Miniflare only passes `--no-sandbox` then).
- Claude Code cloud sessions run `scripts/claude-session-start.sh` via the SessionStart hook in `.claude/settings.json`: it installs dependencies, writes placeholder values to `.env.local`, migrates and seeds local D1, exports `CI=1`, and exports `MOSAIC_REMOTE_BINDINGS=0` unless the environment sets it or provides Access credentials. Sessions with more than one repository skip repository hooks, so run the script from the environment's setup script there.
- A PostToolUse hook (`scripts/claude-post-edit.sh`) runs oxfmt on each file Claude edits and `bun run cf-typegen` after `wrangler.jsonc` changes.
- Deploys, remote migrations, and secret changes are denied to agents in `.claude/settings.json`; a human runs them.
- Worker Previews (`bun run deploy:preview`) use the `previews` block in `wrangler.jsonc`, bound to preview-only D1 (`mosaic-preview`), R2 (`mosaic-og-preview`), rate limiter namespaces, and Analytics Engine dataset.
- In cloud sessions the Cloudflare account is reachable through the claude.ai Cloudflare connector (D1, R2, Workers, docs). The `cloudflare-observability` server in `.mcp.json` needs an OAuth sign-in, so it only works in local sessions.
- Sign-in: `src/server/auth.ts` serves only the Better Auth endpoints in its allowlist, under `/api/auth/`; the browser calls them with plain `fetch` (`src/lib/auth-client.ts`). Sign-ups are closed (`signUpsOpen` in `src/lib/constants.ts`), so an unknown email gets the same answer as a known one but no code; `bun run user:add` adds an account. Codes are limited per IP by Better Auth, and per requester, per inbox and per day by `src/server/sign-in-limits.ts`. Before opening sign-ups, add bot protection to the form. The session is copied into a signed cookie for 5 minutes, so a session revoked elsewhere can last that long.
- Deploy to Cloudflare button: a copy runs in an account with none of our secrets, build variables, or domains, and `src/deploy-button.test.ts` guards that. The button turns every uncommented line of `.env.example` into a required secret and can't set build variables, so `VITE_SITE_URL` is optional: without it `publicEnv.siteUrl` is the origin of the current request, which means it can't be read when a module loads. CI builds without it. `scripts/deploy.ts` generates `BETTER_AUTH_SECRET` when the Worker has none, and `OWNER_EMAIL` (an optional secret) always gets an account.
- Local dev sends no email: `bun run dev` prints each message, with the code in its subject. `BETTER_AUTH_SECRET` comes from `.env.local` there and is a Worker secret in production and previews; changing it signs everyone out.

## Seeing changes

The user can't open a dev server that runs in a cloud container. After UI or generation changes, use the `run-mosaic` skill: start dev, call `/use`, screenshot pages with `node scripts/screenshot-pages.mjs`, look at the images, and send them to the user. The dev server also serves the Local Explorer API (`/cdn-cgi/local/explorer/api`) for local D1, R2, and SQL over request traces and logs.

## Building a feature

1. Schema change? Use the `new-migration` skill. New binding? Use `add-binding`.
2. Server logic goes in `src/server/` with `authMiddleware`, D1 `.bind()` parameters, and a unit or integration test (see `REVIEW.md`). Anything that imports `cloudflare:workers` or only runs in the Worker belongs there; `src/lib/` never imports `src/server/` except a server function called from a route. Server functions check auth and input, then call the module that owns the work (e.g. `src/server/generation.ts` for screenshots), which also clears the caches its change affects.
3. Run the app with `run-mosaic`, look at the result, and send screenshots to the user. For dashboard changes, drive the signed-in UI with a Playwright spec using `signIn` from `e2e/sign-in.ts` (see `e2e/dashboard.spec.ts`), and extend that spec when the flow matters.
4. Run `bun run check`. If only intended UI changed, update the visual baselines and review them.
5. Before opening a PR that touches `src/server`, `src/lib/url.ts`, `/use`, `/i`, migrations, or `wrangler.jsonc`, run the `security-reviewer` subagent. If the PR adds a migration, its description should say that a human must run `bun run db:migrate:preview`.

Project skills and agents in `.claude/`:

- `run-mosaic` — run the app, generate images, screenshot pages, inspect local state
- `new-migration` — add a D1 migration the safe way
- `add-binding` — add a Cloudflare binding everywhere it must appear (production, previews, types, docs)
- `security-reviewer` subagent — checks a diff against `REVIEW.md` before a PR

## Project Structure

```
src/
├── routes/          # TanStack Start file-based routes
├── components/      # UI by area: home/, dashboard/, help/, header/, auth/, and ui/ (dialog, menu, toaster)
├── server/          # Worker-only code: server functions, /use and /i, screenshots, D1, R2, analytics
├── content/         # Markdown content, rendered at build time by src/lib/content-plugin.ts
├── lib/             # Code shared by the browser and the Worker: URLs, SEO, env, constants, types
├── testing/         # Bun test preload and D1 shim
└── styles/          # The one global stylesheet, by area: base, components, site, dashboard, prose
migrations/          # Ordered Wrangler D1 migrations
public/              # Static assets
scripts/             # Claude Code hooks, page screenshots, and local D1 seed data
tests/integration/   # Built-Worker integration tests (node --test)
e2e/                 # Playwright end-to-end tests
.agents/skills/      # Vendored agent skills (TanStack Start, Cloudflare), linked from .claude/skills/
.claude/skills/      # Also holds Mosaic's own skills (run-mosaic, new-migration, add-binding)
.claude/agents/      # Subagents (security-reviewer)
```

## Coding Standards & Best Practices

- Use strict TypeScript with proper type definitions
- Export types from `lib/types.ts` for reusability
- Use functional components with hooks
- Implement proper loading states with `<Skeleton>` (`src/components/skeleton.tsx`)
- Follow the pattern: SignedIn/SignedOut components for authentication states
- TanStack Start route files should stay focused on `validateSearch`, `beforeLoad`, `loader`, and `head`
- Keep route components in the route file; TanStack Start code-splits them automatically
- Markdown is rendered at build time by `src/lib/content-plugin.ts` into `virtual:mosaic-content/<collection>` modules. Import collections through `src/lib/content.ts` or `src/server/content.ts`, never the Markdown pipeline at runtime
- Handle errors gracefully with try/catch blocks
- Use `authMiddleware` (`src/server/middleware.ts`) in server functions to enforce data access
- For DB schema changes, add a Wrangler D1 migration and apply it locally
- Use `env.DB` from `cloudflare:workers` for D1 access in server functions
- Type D1 helper parameters as `D1Queryable` so they accept a Sessions API session. Use `withSession("first-unconstrained")` on read-heavy public paths so reads can hit read replicas
- Use `import { env } from "cloudflare:workers"` for R2 and other bindings
- Styles are plain CSS with semantic class names (`button outline sm`, `card panel`), nested per component, in `src/styles/`. Colors, radii, and shadows are tokens in `base.css`; a color that differs by theme uses `light-dark()` instead of a `.dark` rule. Put hover styles in the file's `@media (hover: hover)` block, and prefer an existing class to a new one. `src/styles/styles.test.ts` fails on a class that no stylesheet defines, a class nothing uses, and on Tailwind, shadcn, clsx, or Radix coming back; write class names as plain strings so it can read them
- Overlays are native: `ui/dialog.tsx` wraps `<dialog>` (`alert` for confirmations) and `ui/menu.tsx` the popover API. Don't add a UI library for something the browser has
- Show loading states during async operations
- Implement proper error boundaries and fallbacks
- Implement proper SEO metadata for all pages
- Use dynamic imports where appropriate. Keep the signed-out pages' JavaScript small: code only the dashboard needs (server functions, the account menu) stays out of the public routes. The dashboard lives at `/dashboard` under the `_app` layout and sign-in at `/sign-in` under `_auth`. Signed-in visitors to `/` are redirected to `/dashboard`
- Icons come from `vadivam-react`; a Vite plugin (`vadivamLite` in `vite.config.ts`) renders them with `src/lib/vadivam-icon.ts` instead of the package's runtime sanitizer
- Show user-friendly error messages
- Log errors appropriately without exposing sensitive data
- Lint with Oxlint (`.oxlintrc.json`)
- Format code with oxfmt (`.oxfmtrc.json`: import sorting)
- Uses Bun as the runtime and package manager
- All database operations go through D1 via `createServerFn` or direct queries in route handlers
- OG image generation is handled internally via the Cloudflare Browser Run `BROWSER` Workers binding using `env.BROWSER.quickAction("screenshot", ...)` — no account ID or API token required. Every screenshot uses the Kitesurf engine (`browser: "kitesurf"` in `src/server/screenshot.ts`), which is cheaper and free during its beta but not pixel-perfect and has no WebGL or video. There is no fallback to Chromium; remove the option to go back to full Chrome. Kitesurf needs remote Browser Run: local dev always renders with Chrome, so check Kitesurf output on a Worker Preview.
- Public client environment variables must use the `VITE_` prefix
- Website URL format: always clean and normalize URLs before storage
- Suggest new instructions or improvements to this file as the project evolves.
