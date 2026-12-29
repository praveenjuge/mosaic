import { OG_IMAGE_SIZE } from "@/lib/constants";
import { blockedRequestPatterns } from "@/server/blocked-requests";
import { CONSENT_BANNER_CSS } from "@/server/consent-banners";
import { env } from "cloudflare:workers";

/**
 * Deny marker in the user agent of Mosaic's own Browser Run sessions. If a
 * captured page redirects back to `/use`, Chromium keeps this user agent and
 * the request is stopped before another screenshot can start. It only ever
 * denies, so spoofing it cannot grant access.
 */
const MOSAIC_RENDERER_MARKER = "MosaicBrowserRun/1.0";
const MOSAIC_RENDERER_USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) " +
  "AppleWebKit/537.36 (KHTML, like Gecko) " +
  `Chrome/152.0.0.0 Safari/537.36 ${MOSAIC_RENDERER_MARKER}`;

/** What Mosaic calls itself when it fetches a page's HTML. */
export const MOSAIC_FETCHER_MARKER = "MosaicBot/1.0";

/**
 * Whether Mosaic itself sent this request, as a screenshot or a page fetch.
 * The page fetch matters for a site on several hostnames: `/use` only
 * recognizes its own URL on the one that was asked.
 */
export function isMosaicRendererRequest(request: Request): boolean {
  const userAgent = request.headers.get("User-Agent") ?? "";
  return (
    userAgent.includes(MOSAIC_RENDERER_MARKER) ||
    userAgent.includes(MOSAIC_FETCHER_MARKER)
  );
}

/**
 * Take a JPEG screenshot of the given URL via the Cloudflare Browser Run
 * `screenshot` Quick Action, called directly through the `BROWSER` Workers
 * binding (`env.BROWSER.quickAction`).
 *
 * Every screenshot (production and demo) uses the Kitesurf engine
 * (`browser: "kitesurf"`): cheaper and free while in beta, but not
 * pixel-perfect, with no WebGL or video. Remove the option to go back to
 * Browser Run's default Chromium.
 * @see https://developers.cloudflare.com/browser-run/kitesurf/
 *
 * Using the binding talks to Browser Run directly over Cloudflare's network —
 * no account ID or API token required. Requires a compatibility date of
 * `2026-03-24` or later and a `browser` binding in `wrangler.jsonc`.
 *
 * Uses `networkidle2` (≤ 2 open connections for 500 ms) instead of
 * `networkidle0` to avoid stalling on sites with persistent connections
 * (analytics beacons, websockets, long-polling), and blocks known tracker
 * hosts and media so the network goes idle sooner. Consent platforms are
 * blocked too, and `CONSENT_BANNER_CSS` hides self-hosted banners.
 * `bestAttempt` takes the screenshot anyway when a page never goes idle
 * within the timeout, instead of failing after it. The timeout leaves room
 * for the page fetch inside the ~30 s a background refresh gets after its
 * response.
 *
 * Production `/use` logs show Browser Run failing transiently (empty-message
 * throws from the binding that the same URL's next request does not repeat),
 * so binding throws and 429/5xx answers are retried once. Other 4xx answers
 * reject the options or the URL, so retrying them only costs a second
 * browser run. A recovered failure still logs a `[SCREENSHOT]` warning, so
 * intermittent Browser Run trouble stays visible in Observability.
 */
const MAX_ATTEMPTS = 2;
const RETRY_DELAY_MS = 250;

export async function takeScreenshot(url: string): Promise<ArrayBuffer> {
  const options: BrowserRunScreenshotOptions = {
    url,
    // Miniflare's local Browser Run (dev without remote bindings) rejects
    // Kitesurf, so local screenshots go straight to its Chrome.
    ...(import.meta.env.MOSAIC_LOCAL_BROWSER_RUN
      ? {}
      : { browser: "kitesurf" as const }),
    userAgent: MOSAIC_RENDERER_USER_AGENT,
    viewport: { ...OG_IMAGE_SIZE },
    gotoOptions: { waitUntil: "networkidle2", timeout: 10_000 },
    bestAttempt: true,
    rejectRequestPattern: blockedRequestPatterns(url),
    rejectResourceTypes: ["media"],
    addStyleTag: [
      { content: "* { overflow: hidden; }" },
      { content: CONSENT_BANNER_CSS },
    ],
    screenshotOptions: { type: "jpeg", quality: 80 },
  };

  let lastError: unknown;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    if (attempt > 1) {
      console.warn(
        "[SCREENSHOT] Browser Run attempt failed, retrying once:",
        lastError,
      );
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    }
    let response: Response;
    try {
      // `env.BROWSER` is an RPC stub: reading `.bind` (or detaching the
      // method) is itself an RPC call the receiver doesn't implement, so the
      // method is always called on the stub.
      response = await env.BROWSER.quickAction("screenshot", options);
    } catch (error) {
      lastError = error;
      continue;
    }
    if (response.ok) return response.arrayBuffer();
    const message = await response.text().catch(() => "");
    lastError = new Error(
      `Browser Run returned ${response.status}: ${message}`,
    );
    if (response.status !== 429 && response.status < 500) break;
  }
  throw lastError;
}
