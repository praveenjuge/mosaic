/**
 * Taking and storing a page's screenshot, and the dashboard actions that
 * start one or throw images away. Every screenshot goes through
 * `generateImage()`, behind its guards (REVIEW.md).
 */

import { canonicalPage, parseWebsiteUrl, validateOutboundUrl } from "@/lib/url";
import { recordGenerationEvent } from "@/server/analytics";
import type { D1Queryable } from "@/server/db";
import {
  reserveGeneration,
  userClientKey,
  type GenerationKind,
} from "@/server/generation-usage";
import { cacheGeneratedImage } from "@/server/image-serving";
import {
  acquireGenerationLock,
  expirePageImage,
  expireSiteImages,
  findGlobalImage,
  newImageKey,
  recordGlobalImageAndRelease,
  releaseGenerationLock,
} from "@/server/image-store";
import { fetchPublicPage } from "@/server/metadata";
import { takeScreenshot } from "@/server/screenshot";
import { forgetPages, forgetUnregistered } from "@/server/use-cache";
import { env, waitUntil } from "cloudflare:workers";

/** A page to screenshot, and the request that asked for it. */
export type Target = {
  url: URL;
  pageUrl: string;
  hostname: string;
  requestHostname: string;
  /** Origin of the request, which serves `/i/*` for this deployment. */
  requestOrigin: string;
};

/**
 * The page a user-supplied URL names, or why this deployment may not
 * screenshot it.
 */
export function resolveTarget(
  value: string,
  requestUrl: string,
): Target | { error: string } {
  const { hostname: requestHostname, origin: requestOrigin } = new URL(
    requestUrl,
  );
  const url = parseWebsiteUrl(value);
  if (!url) return { error: "Please enter a valid website URL." };
  const error = validateOutboundUrl(url, requestHostname);
  if (error) return { error };
  const page = canonicalPage(url);
  return {
    ...page,
    url: new URL(page.pageUrl),
    requestHostname,
    requestOrigin,
  };
}

/**
 * Reserve one screenshot against the daily budgets while the page fetch that
 * validates the target's redirects runs alongside. `null` when the budget
 * is spent, after cancelling the fetch and its body.
 */
export async function fetchPageWithinBudget(
  db: D1Queryable,
  kind: GenerationKind,
  client: string,
  target: Target,
  deadline?: AbortSignal,
): Promise<{ page: ReturnType<typeof fetchPublicPage> } | null> {
  const controller = new AbortController();
  const signal = deadline
    ? AbortSignal.any([controller.signal, deadline])
    : controller.signal;
  const page = fetchPublicPage(target.url, target.requestHostname, signal);
  // Awaited only once the budget is reserved.
  page.catch(() => {});

  let reserved = false;
  try {
    reserved = await reserveGeneration(db, kind, client, target.hostname);
  } finally {
    if (!reserved) controller.abort();
  }
  return reserved ? { page } : null;
}

/** Overall limit for resolving a page's redirects before a screenshot. */
const PAGE_FETCH_DEADLINE_MS = 8_000;

export type GenerationResult =
  | { status: "ready"; key: string }
  | { status: "rate_limited" | "locked" | "budget_exhausted" | "failed" };

/**
 * Take and store a fresh screenshot of `target`, behind the rate limit,
 * generation lock and daily budget, in that order. Records the outcome. If
 * the image is already fresh once the lock is held, returns it instead.
 *
 * D1 writes go to the primary, which can be far from this colo, so they are
 * batched: lock and re-read, then the budgets, then record and release.
 * The page fetch only validates redirects, so it runs while the budget is
 * reserved; the screenshot waits for both.
 *
 * Every screenshot gets a new R2 key, so an `/i/<key>` URL never changes
 * content and can be cached for good. The image it replaces is deleted;
 * `/i/*` redirects its old URL to the new key.
 */
export async function generateImage(
  db: D1Queryable,
  target: Target,
  client: string,
): Promise<GenerationResult> {
  const { pageUrl, hostname } = target;
  const skip = (
    status: Exclude<GenerationResult["status"], "ready">,
    durationMs?: number,
  ): GenerationResult => {
    recordGenerationEvent({ outcome: status, hostname, pageUrl, durationMs });
    return { status };
  };

  const rateLimit = await env.SITE_RATE_LIMITER.limit({ key: client });
  if (!rateLimit.success) return skip("rate_limited");

  const lock = await acquireGenerationLock(db, pageUrl);
  if (!lock) return skip("locked");

  let released = false;
  try {
    const { current } = lock;
    if (current && current.expiresAt > Date.now()) {
      return { status: "ready", key: current.key };
    }

    const startedAt = Date.now();
    // Background runs get about 30 s after the response, so the page
    // fetch, redirects included, must leave room for the screenshot.
    const fetched = await fetchPageWithinBudget(
      db,
      "production",
      client,
      target,
      AbortSignal.timeout(PAGE_FETCH_DEADLINE_MS),
    );
    if (!fetched) return skip("budget_exhausted");

    let finalUrl: URL;
    try {
      const page = await fetched.page;
      await page.response.body?.cancel();
      finalUrl = page.finalUrl;
    } catch (error) {
      // The website's own answer, such as a 404 for a page that doesn't
      // exist, or a timeout: worth seeing, but not a Mosaic failure. Logged
      // as text, since Observability reports an Error object as an error.
      console.warn(`[USE] Could not fetch the page to screenshot: ${error}`);
      return skip("failed", Date.now() - startedAt);
    }

    try {
      const image = await takeScreenshot(finalUrl.toString());
      const key = await newImageKey(pageUrl);
      const stored = await env.OG_BUCKET.put(key, image, {
        httpMetadata: { contentType: "image/jpeg" },
      });
      await recordGlobalImageAndRelease(
        db,
        target,
        key,
        image.byteLength,
        lock.leaseToken,
      );
      released = true;

      cacheGeneratedImage(target.requestOrigin, key, image, stored.httpEtag);
      if (current && current.key !== key) {
        waitUntil(
          env.OG_BUCKET.delete(current.key).catch((error) =>
            console.error("[USE] Failed to delete replaced image:", error),
          ),
        );
      }

      recordGenerationEvent({
        outcome: "generated",
        hostname,
        pageUrl,
        durationMs: Date.now() - startedAt,
        bytes: image.byteLength,
      });
      return { status: "ready", key };
    } catch (error) {
      console.error("[USE] Failed to generate or persist image:", error);
      return skip("failed", Date.now() - startedAt);
    }
  } finally {
    if (!released) {
      await releaseGenerationLock(db, pageUrl, lock.leaseToken).catch((error) =>
        console.error("[USE] Failed to release generation lock:", error),
      );
    }
  }
}

const logError = (message: string) => (error: unknown) => {
  console.error(message, error);
};

/**
 * After a user saves a website: forget this colo's cached "not registered"
 * answer for it, and screenshot its home page after the response unless a
 * fresh image exists, so the first social crawler finds one ready. Counted
 * against the user's budget.
 */
export function siteSaved(
  hostname: string,
  userId: string,
  requestUrl: string,
): void {
  const target = resolveTarget(hostname, requestUrl);
  if ("error" in target) return;
  waitUntil(
    forgetUnregistered(target.requestOrigin, target.hostname).catch(
      logError("[SITES] Failed to clear cached /use answer:"),
    ),
  );
  waitUntil(
    (async () => {
      const db = env.DB;
      const image = await findGlobalImage(db, target.pageUrl);
      if (image && image.expiresAt > Date.now()) return;
      await generateImage(db, target, userClientKey(userId));
    })().catch(logError("[SITES] Failed to warm site image:")),
  );
}

/**
 * Mark every image of one of the user's websites expired, so each page is
 * screenshotted again on its next `/use` request. Old images keep serving
 * until then, and `generateImage()` deletes each one once it is replaced.
 * Returns how many were expired, or `null` when the site isn't the user's.
 */
export async function regenerateSite(
  siteId: number,
  userId: string,
  requestUrl: string,
): Promise<number | null> {
  const pageUrls = await expireSiteImages(env.DB, siteId, userId);
  if (!pageUrls) return null;
  if (pageUrls.length === 0) return 0;

  waitUntil(
    forgetPages(new URL(requestUrl).origin, pageUrls).catch(
      logError("[SITES] Failed to clear cached /use answers:"),
    ),
  );
  return pageUrls.length;
}

/**
 * Take a new screenshot of one page of the user's websites now. Its image
 * is marked expired first, so `generateImage()` replaces it; the old one
 * keeps serving until then, and stays if the screenshot is skipped (the next
 * `/use` request refreshes it). Counted against the user's budget.
 */
export async function regeneratePage(
  pageUrl: string,
  userId: string,
  requestUrl: string,
): Promise<GenerationResult> {
  const target = resolveTarget(pageUrl, requestUrl);
  if ("error" in target) throw new Error(target.error);

  const db = env.DB;
  if (!(await expirePageImage(db, target, userId))) {
    throw new Error("Image not found.");
  }
  await forgetPages(target.requestOrigin, [target.pageUrl]).catch(
    logError("[USE] Failed to clear cached /use answer:"),
  );
  return generateImage(db, target, userClientKey(userId));
}
