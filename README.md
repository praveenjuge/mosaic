# Mosaic

Mosaic automatically generates Open Graph images for websites by taking screenshots with Cloudflare Browser Run.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/praveenjuge/mosaic)

## Deploy your own

You need a Cloudflare account and a domain on it that is [onboarded in Email Sending](https://developers.cloudflare.com/email-service/configuration/domains/), because Mosaic emails its sign-in codes. On the Workers Free plan, also add your own email as a [verified destination address](https://developers.cloudflare.com/email-service/configuration/destination-addresses/): only verified addresses can receive codes there. Workers Paid sends to anyone.

1. Click **Deploy to Cloudflare** and connect your GitHub or GitLab account.
2. Set `OWNER_EMAIL` to your email address, and change `AUTH_EMAIL_FROM` to an address on your Email Sending domain, such as `login@example.com`. Leave the other values as they are.
3. Deploy. This creates the database and bucket, applies the migrations, and generates the session secret.
4. Open the Worker's URL and sign in with your `OWNER_EMAIL`.

Sign-ups stay closed to everyone else. Add people with `bun run user:add someone@example.com --remote` from a clone of your copy, or open sign-ups with `signUpsOpen` in `src/lib/constants.ts`. Change `support_email` and `author_name` in that file too: "Request access" writes to that address.

To use a custom domain, add it in the Worker's **Settings → Domains & Routes**. Mosaic uses whichever address it is opened on. If yours answers on several, set `VITE_SITE_URL` to the main one (`https://mosaic.example.com`) in **Settings → Build → Build variables and secrets**, so canonical links and the sitemap always name it.

If no code arrives, look in the Worker's logs for "Failed to send a sign-in code". It usually means `AUTH_EMAIL_FROM` isn't on an onboarded domain.

## Local development

```sh
bun install --frozen-lockfile
bash scripts/write-placeholder-env.sh
bun run db:migrate:local
bun run db:seed:local
bun run dev
```

The script writes a placeholder session secret to `.env.local`. D1 and R2 always use local state in `.wrangler/`.

By default the dev server takes screenshots with a local Chrome that Miniflare runs in place of Browser Run, so `/use` works without a Cloudflare account. To use the real Browser Run binding instead, set `CLOUDFLARE_API_TOKEN`, or run `wrangler login` and start dev with `MOSAIC_REMOTE_BINDINGS=1`. If your account's workers.dev subdomain is behind Cloudflare Access, the remote proxy also needs an Access service token in `CLOUDFLARE_ACCESS_CLIENT_ID` and `CLOUDFLARE_ACCESS_CLIENT_SECRET`. `bun run build` never uses remote bindings.

`bun run db:seed:local` registers `example.com`, so `http://localhost:3000/use?url=https://example.com` generates an image right away.

To sign in locally, run `bun run user:add you@example.com` once. Local dev sends no email: the terminal running `bun run dev` prints the message, with the code in its subject.

## Tests

```sh
bun run test               # unit tests
bun run build && bun run test:integration  # built Worker in workerd
bun run test:e2e           # Playwright against the dev server
bun run test:visual        # pixel baselines in the pinned Playwright image (Docker, Linux)
bun run check              # everything CI runs
```

CI runs lint, format, type, and binding-type checks plus all four suites on every pull request.

## Previews

`bun run deploy:preview` deploys the current branch as a Worker Preview with its own URL, bound to preview-only D1, R2, rate limiters, and Analytics Engine data (see the `previews` block in `wrangler.jsonc`). In your own copy, create those resources first and put their names and ids there and in `wrangler.preview-db.jsonc`.

## Claude Code

The repository is set up for [Claude Code on the web](https://code.claude.com/docs/en/claude-code-on-the-web): a SessionStart hook (`.claude/settings.json`) installs dependencies, writes placeholder values, and prepares local D1, so cloud sessions can build, test, and generate screenshots without any credentials. A post-edit hook keeps files formatted and binding types current. Project skills (`run-mosaic`, `new-migration`, `add-binding`) and a `security-reviewer` subagent live in `.claude/`. Project instructions live in `AGENTS.md`, which `CLAUDE.md` imports.

## License

[MIT](LICENSE)
