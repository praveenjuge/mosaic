import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";

import { screenshotWithRetry } from "./screenshot-retry";

const okImage = (byte: number) =>
  new Response(new Uint8Array([byte]).buffer, { status: 200 });

const state = {
  calls: 0,
  outcomes: [] as Array<Error | Response>,
};

const quickAction = async () => {
  state.calls += 1;
  const outcome = state.outcomes.shift() ?? okImage(1);
  if (outcome instanceof Error) {
    throw outcome;
  }
  return outcome;
};

const options = { url: "https://example.com" } as BrowserRunScreenshotOptions;

beforeEach(() => {
  state.calls = 0;
  state.outcomes = [];
});

describe("screenshotWithRetry", () => {
  test("returns the image on the first attempt when Browser Run answers", async () => {
    state.outcomes = [okImage(9)];
    const image = await screenshotWithRetry(quickAction, options);
    expect(new Uint8Array(image)).toEqual(new Uint8Array([9]));
    expect(state.calls).toBe(1);
  });

  test("retries a transient binding failure once and returns the image", async () => {
    state.outcomes = [new Error(""), okImage(9)];
    const image = await screenshotWithRetry(quickAction, options);
    expect(new Uint8Array(image)).toEqual(new Uint8Array([9]));
    expect(state.calls).toBe(2);
  });

  test("gives up after one retry when Browser Run keeps failing", async () => {
    state.outcomes = [new Error(""), new Error("")];
    await expect(screenshotWithRetry(quickAction, options)).rejects.toThrow();
    expect(state.calls).toBe(2);
  });

  test("retries a 429 answer from Browser Run", async () => {
    state.outcomes = [new Response("slow down", { status: 429 }), okImage(7)];
    const image = await screenshotWithRetry(quickAction, options);
    expect(new Uint8Array(image)).toEqual(new Uint8Array([7]));
    expect(state.calls).toBe(2);
  });

  test("does not retry a 4xx answer other than 429", async () => {
    state.outcomes = [new Response("bad options", { status: 400 })];
    await expect(screenshotWithRetry(quickAction, options)).rejects.toThrow(
      "Browser Run returned 400",
    );
    expect(state.calls).toBe(1);
  });
});

describe("exhausted retries", () => {
  test("rejects with the last status when 5xx answers exhaust the retry", async () => {
    state.outcomes = [
      new Response("broken", { status: 500 }),
      new Response("still broken", { status: 503 }),
    ];
    await expect(screenshotWithRetry(quickAction, options)).rejects.toThrow(
      "Browser Run returned 503",
    );
    expect(state.calls).toBe(2);
  });
});

describe("recovered failure logging", () => {
  let warn: ReturnType<typeof spyOn>;
  beforeEach(() => {
    warn = spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    warn.mockRestore();
  });

  test("warns once when the first attempt fails and the retry recovers", async () => {
    state.outcomes = [new Error(""), okImage(9)];
    await screenshotWithRetry(quickAction, options);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  test("warns once when a retryable answer precedes the image", async () => {
    state.outcomes = [new Response("slow down", { status: 429 }), okImage(7)];
    await screenshotWithRetry(quickAction, options);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  test("does not warn when a 4xx fails without a retry", async () => {
    state.outcomes = [new Response("bad options", { status: 400 })];
    await expect(screenshotWithRetry(quickAction, options)).rejects.toThrow();
    expect(warn).not.toHaveBeenCalled();
  });
});
