/**
 * The public `GET /use?url=<page>` endpoint.
 *
 * - Default: production generation. Only hostnames saved by a user are
 *   served. A shared image redirects (307) straight to `/i/<key>`; an expired
 *   one is regenerated after the response. A missing one is generated behind
 *   the rate limit, generation lock and daily budget, falling back to the
 *   example image. The colo's Cache API remembers fresh answers for a few
 *   minutes, so repeat crawler hits skip D1.
 * - `mode=demo`: the home page demo. Returns page metadata and an inline
 *   screenshot as JSON, without D1 image records or R2.
 *
 * `src/server.ts` adds the CORS and security headers.
 */

import type { DemoPreview, DemoResponse } from "@/lib/types";
import { publicImageUrl } from "@/lib/url";
import { recordGenerationEvent } from "@/server/analytics";
import type { D1Queryable } from "@/server/db";
import {
  fetchPageWithinBudget,
  generateImage,
  resolveTarget,
  type Target,
} from "@/server/generation";
import {
  dailyBudgetHeaders,
  limitReachedHeaders,
  requestClientKey,
  secondsUntilDailyReset,
  type GenerationKind,
} from "@/server/generation-usage";
import {
  findGlobalImage,
  findGlobalImageOrLock,
  isHostnameAssociated,
} from "@/server/image-store";
import { extractMetadata } from "@/server/metadata";
import { isMosaicRendererRequest, takeScreenshot } from "@/server/screenshot";
import {
  recallUseAnswer,
  rememberFreshImage,
  rememberUnregistered,
} from "@/server/use-cache";
import { env, waitUntil } from "cloudflare:workers";

const FALLBACK_IMAGE_PATH = "/images/mosaic-example-og-f9e253a9.png";
const NO_STORE = "private, no-store";

function json(
  body: object,
  status: number,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...extraHeaders },
  });
}

/**
 * Redirect to the current service-owned image. D1 controls automatic renewal,
 * so this response is not cached independently of the global image record.
 */
function redirect(
  location: string,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(null, {
    status: 307,
    headers: {
      Location: location,
      "Cache-Control": NO_STORE,
      ...extraHeaders,
    },
  });
}

function fallbackImageUrl(request: Request): string {
  return new URL(FALLBACK_IMAGE_PATH, request.url).toString();
}

function toJpegDataUrl(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return `data:image/jpeg;base64,${btoa(binary)}`;
}

/**
 * Fetch the page once, then read its metadata and screenshot it. A per-client
 * limiter and a global daily budget protect the shared Browser Run
 * allowance before paid work begins; the page fetch runs while the budget
 * is reserved.
 */
async function handleDemoRequest(
  request: Request,
  target: Target,
): Promise<Response> {
  const noStore = {
    "Cache-Control": NO_STORE,
    ...dailyBudgetHeaders("demo"),
  };
  const client = requestClientKey(request);

  const rateLimit = await env.DEMO_RATE_LIMITER.limit({ key: client });
  if (!rateLimit.success) {
    return json(
      {
        error: "Too many demo requests. Please try again in a minute.",
      } satisfies DemoResponse,
      429,
      limitReachedHeaders("demo", 60),
    );
  }

  const fetched = await fetchPageWithinBudget(env.DB, "demo", client, target);
  if (!fetched) {
    return json(
      {
        normalizedUrl: target.pageUrl,
        title: "",
        description: "",
        image: "",
        imageUrl: fallbackImageUrl(request),
        notice:
          "Live screenshot capacity is currently busy. Showing an example image.",
      } satisfies DemoPreview,
      200,
      { ...noStore, ...limitReachedHeaders("demo", secondsUntilDailyReset()) },
    );
  }

  const { page } = fetched;
  const [metadata, screenshot] = await Promise.allSettled([
    page.then(({ response, finalUrl }) => extractMetadata(response, finalUrl)),
    page.then(({ finalUrl }) => takeScreenshot(finalUrl.toString())),
  ]);
  const meta =
    metadata.status === "fulfilled"
      ? metadata.value
      : { title: "", description: "", image: "" };

  return json(
    {
      normalizedUrl: target.pageUrl,
      ...meta,
      imageUrl:
        screenshot.status === "fulfilled"
          ? toJpegDataUrl(screenshot.value)
          : null,
      ...(screenshot.status === "rejected"
        ? {
            error:
              screenshot.reason instanceof Error
                ? screenshot.reason.message
                : "Failed to generate OG image",
          }
        : {}),
    } satisfies DemoPreview,
    200,
    noStore,
  );
}

/**
 * How long a request waits for a first image another request is taking.
 * Covers a slow first screenshot: the page fetch can take 8 s and Browser
 * Run's page load 10 s more, and production first images have taken 12 s.
 */
const LOCKED_WAIT_MS = 20_000;
const LOCKED_POLL_MS = 1_000;

/**
 * Wait for the request holding the page's lock to store its first image.
 * Social crawlers often fetch a new link several times at once, and most
 * don't retry, so waiting beats refusing. Stops early if the lock is
 * released without an image.
 */
async function waitForFirstImage(pageUrl: string): Promise<string | null> {
  // The primary: replicas may not have the new row yet.
  const db = env.DB;
  const deadline = Date.now() + LOCKED_WAIT_MS;
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, LOCKED_POLL_MS));
    const { image, locked } = await findGlobalImageOrLock(db, pageUrl);
    if (image) return image.key;
    if (!locked) return null;
  }
  return null;
}

function unregistered(kind: GenerationKind): Response {
  return json(
    { error: "Website must be added to Mosaic before generating OG images" },
    404,
    dailyBudgetHeaders(kind),
  );
}

async function handleProductionRequest(
  request: Request,
  target: Target,
): Promise<Response> {
  const { pageUrl, hostname, requestOrigin } = target;
  const budget = dailyBudgetHeaders("production");
  const record = (outcome: "cache_hit" | "stale_hit" | "unregistered") =>
    recordGenerationEvent({ outcome, hostname, pageUrl });

  const remembered = await recallUseAnswer(requestOrigin, target);
  if (remembered?.kind === "unregistered") {
    record("unregistered");
    return unregistered("production");
  }
  if (remembered?.kind === "fresh") {
    record("cache_hit");
    return redirect(publicImageUrl(remembered.key, requestOrigin), budget);
  }

  // A session lets these lookups hit the nearest D1 read replica. Later
  // writes go to the primary, and the session keeps them sequentially
  // consistent.
  const db = env.DB.withSession("first-unconstrained");
  const lookUp = (from: D1Queryable) =>
    Promise.all([
      isHostnameAssociated(from, hostname),
      findGlobalImage(from, pageUrl),
    ]);
  const [isAssociated, image] = await lookUp(db).catch(async (error) => {
    // D1 can turn reads away as overloaded during a platform event while
    // this database is nearly idle, and doesn't retry that error itself.
    // Both reads are idempotent, so try once more on the primary.
    if (!String(error).includes("D1 DB is overloaded")) throw error;
    // Logged as text, since Observability reports an Error object as an
    // error even in a warning.
    console.warn(`[USE] Retrying lookups on the primary after: ${error}`);
    await new Promise((resolve) =>
      setTimeout(resolve, 100 + Math.random() * 200),
    );
    return lookUp(env.DB);
  });

  if (!isAssociated) {
    record("unregistered");
    rememberUnregistered(requestOrigin, hostname);
    return unregistered("production");
  }

  if (image) {
    if (image.expiresAt > Date.now()) {
      record("cache_hit");
      rememberFreshImage(requestOrigin, pageUrl, image);
    } else {
      // Serve the stale image now and refresh it after the response, so
      // social crawlers never wait for a screenshot they would time out on.
      record("stale_hit");
      // The generation lock dedupes concurrent refreshes of one page.
      waitUntil(generateImage(db, target, requestClientKey(request)));
    }
    return redirect(publicImageUrl(image.key, requestOrigin), budget);
  }

  const result = await generateImage(db, target, requestClientKey(request));
  if (result.status === "ready") {
    return redirect(publicImageUrl(result.key, requestOrigin), budget);
  }
  if (result.status === "locked") {
    const key = await waitForFirstImage(pageUrl);
    if (key) return redirect(publicImageUrl(key, requestOrigin), budget);
    return json(
      { error: "This image is already being generated. Please retry shortly." },
      503,
      { "Retry-After": "2", "Cache-Control": NO_STORE, ...budget },
    );
  }
  // A limit sends the example image rather than an error, so the reason and
  // the wait are in the headers instead.
  if (result.status === "rate_limited") {
    return redirect(
      fallbackImageUrl(request),
      limitReachedHeaders("production", 60),
    );
  }
  if (result.status === "budget_exhausted") {
    return redirect(
      fallbackImageUrl(request),
      limitReachedHeaders("production", secondsUntilDailyReset()),
    );
  }
  return redirect(fallbackImageUrl(request), budget);
}

export async function handleUseRequest(request: Request): Promise<Response> {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("mode");
  // Every answer names the budget, including the ones that never reach a
  // screenshot.
  const budget = dailyBudgetHeaders(mode === "demo" ? "demo" : "production");
  try {
    const rawUrl = searchParams.get("url");
    if (!rawUrl) {
      return json({ error: "URL parameter is required" }, 400, budget);
    }

    // A captured page can redirect the browser back to /use. The renderer's
    // deny-only marker stops recursion without restricting ordinary browsers
    // and social crawlers.
    if (isMosaicRendererRequest(request)) {
      return json(
        { error: "Recursive screenshot request blocked." },
        400,
        budget,
      );
    }

    const target = resolveTarget(rawUrl, request.url);
    if ("error" in target) return json({ error: target.error }, 400, budget);

    return await (mode === "demo"
      ? handleDemoRequest(request, target)
      : handleProductionRequest(request, target));
  } catch (error) {
    console.error("[USE] Unhandled error:", error);
    return json({ error: "Internal server error" }, 500, budget);
  }
}
