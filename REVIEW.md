# Review guidelines

Mosaic is a public screenshot service on Cloudflare Workers. Prioritize these
when reviewing a pull request:

## Security

- Every outbound URL passes `validateOutboundUrl()` in `src/lib/url.ts`, and
  pages are fetched through `fetchPublicPage()` in `src/server/metadata.ts` so
  each redirect is validated, before anything fetches or screenshots them.
  Flag any new fetch or Browser Run call that skips them (SSRF).
- Server functions that read or change user data use `authMiddleware`
  (`src/server/middleware.ts`) and scope every D1 query to `userId`.
- Better Auth serves only the endpoints listed in `src/server/auth.ts`. Codes
  stay hashed, limited per IP, requester and inbox, and out of logs, and requesting
  one answers the same whether or not the email has an account.
- D1 queries use `.bind()` parameters, never string interpolation.
- `/use` and `/i/*` are public, CORS-open endpoints. They answer in
  `src/server.ts` before Start runs, which adds their CORS and security
  headers. They must not set cookies, and they
  must not expose per-user data.
- No secrets in client code. Public client values use `VITE_`.

## Correctness

- `/use` redirects stay `private, no-store`: D1 `expires_at` is the source of
  truth for renewal. The colo's Cache API may remember a fresh answer for at
  most 5 minutes and never past `expires_at`. Each screenshot gets a new versioned R2 key
  (`src/server/image-store.ts`), so only `/i/*` responses for versioned keys may be
  `immutable` and cached; nothing may ever write different bytes to an
  existing versioned key.
- Generation keeps its guards in order: rate limit, generation lock, daily
  budget, then screenshot, all inside `generateImage()`. The page fetch that
  validates redirects may run while the budget is reserved, but is cancelled
  if the reservation fails. The lock is always
  released. Background work (stale refreshes, warming a new site) and
  dashboard regeneration go through `generateImage()` too
  (`src/server/generation.ts`).
- Schema changes come with a new file in `migrations/`; existing migrations
  are never edited.
- `wrangler.jsonc` changes are mirrored in the `previews` block when they add
  a storage binding, and come with regenerated `worker-configuration.d.ts`.
- Dev-only code (such as placeholder keys) stays behind
  `import.meta.env.DEV` or out of the Worker bundle.

## Tests

- New server logic has a unit test in `src/`, or an integration test in
  `tests/integration/` when it depends on D1, R2, or routing.
- UI flows that matter to signed-out visitors have a Playwright spec in `e2e/`.

Don't flag formatting or import order: oxfmt and Oxlint run in CI.
