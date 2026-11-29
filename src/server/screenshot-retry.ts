/**
 * One screenshot attempt plus one retry. Production `/use` logs show Browser
 * Run failing transiently — empty-message throws from the binding that the
 * same URL's next request does not repeat — so a single retry recovers
 * generations that would otherwise be recorded as failed. Binding throws and
 * 429/5xx answers are retried; other 4xx answers reject the options or the
 * URL, so retrying them only costs a second browser run. A recovered failure
 * still logs a `[SCREENSHOT]` warning so intermittent Browser Run trouble
 * stays visible in Observability instead of disappearing into the retry.
 */

const MAX_ATTEMPTS = 2;
const RETRY_DELAY_MS = 250;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type QuickAction = (
  action: "screenshot",
  options: BrowserRunScreenshotOptions,
) => Promise<Response>;

export const screenshotWithRetry = async (
  quickAction: QuickAction,
  options: BrowserRunScreenshotOptions,
): Promise<ArrayBuffer> => {
  let lastError: unknown;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    let response: Response;
    try {
      response = await quickAction("screenshot", options);
    } catch (error) {
      lastError = error;
      if (attempt < MAX_ATTEMPTS) {
        console.warn(
          "[SCREENSHOT] Browser Run attempt failed, retrying once:",
          error,
        );
        await sleep(RETRY_DELAY_MS);
      }
      continue;
    }
    if (response.ok) {
      return response.arrayBuffer();
    }
    const message = await response.text().catch(() => "");
    lastError = new Error(
      `Browser Run returned ${response.status}: ${message}`,
    );
    if (response.status !== 429 && response.status < 500) {
      break;
    }
    if (attempt < MAX_ATTEMPTS) {
      console.warn(
        `[SCREENSHOT] Browser Run returned ${response.status}, retrying once`,
      );
      await sleep(RETRY_DELAY_MS);
    }
  }
  throw lastError;
};

/**
 * Kitesurf is a beta engine: when it breaks upstream, every render fails
 * with an empty-message binding throw that a fast retry cannot ride out
 * (production saw ~100% generation failure while `browser: "kitesurf"` was
 * set, with chromium-era renders healthy days earlier). After the kitesurf
 * attempts fail, drop the engine option and let Browser Run's default
 * Chromium take the same shot, so one engine's outage cannot stop image
 * generation. Options without a `browser` key already use the default
 * engine, so there is nothing to fall back to and the error propagates.
 */
export const screenshotWithEngineFallback = async (
  quickAction: QuickAction,
  options: BrowserRunScreenshotOptions,
): Promise<ArrayBuffer> => {
  try {
    return await screenshotWithRetry(quickAction, options);
  } catch (error) {
    if (!("browser" in options)) {
      throw error;
    }
    const fallbackOptions = { ...options };
    delete fallbackOptions.browser;
    console.warn(
      "[SCREENSHOT] Kitesurf render failed, retrying with the default engine:",
      error,
    );
    return screenshotWithRetry(quickAction, fallbackOptions);
  }
};
