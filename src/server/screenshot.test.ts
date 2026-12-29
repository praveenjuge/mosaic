import { resetWorkerRuntime, testEnv } from "@/testing/worker-runtime";
import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { isMosaicRendererRequest, takeScreenshot } from "./screenshot";

const okImage = (byte: number) =>
  new Response(new Uint8Array([byte]).buffer, { status: 200 });

let calls: Array<{ action: string; options: { browser?: string } }>;
let outcomes: Array<Error | Response>;
let warn: ReturnType<typeof spyOn>;

beforeEach(() => {
  calls = [];
  outcomes = [];
  warn = spyOn(console, "warn").mockImplementation(() => {});
  // On the production binding, reading `.bind` (or any unknown property)
  // from a method is itself an RPC call and throws. This stand-in does the
  // same, so detaching `quickAction` from the stub cannot come back unnoticed.
  const quickAction = new Proxy(
    async (action: string, options: { browser?: string }) => {
      calls.push({ action, options });
      const outcome = outcomes.shift() ?? okImage(1);
      if (outcome instanceof Error) throw outcome;
      return outcome;
    },
    {
      get(target, prop, receiver) {
        if (prop === "bind") {
          throw new TypeError(
            'The RPC receiver does not implement the method "bind".',
          );
        }
        return Reflect.get(target, prop, receiver);
      },
    },
  );
  testEnv.BROWSER = { quickAction };
});

afterEach(() => {
  warn.mockRestore();
  resetWorkerRuntime();
});

const screenshotBytes = async () =>
  new Uint8Array(await takeScreenshot("https://example.com/"));

describe("takeScreenshot", () => {
  test("takes a Kitesurf screenshot through the Browser Run binding", async () => {
    outcomes = [okImage(9)];
    expect(await screenshotBytes()).toEqual(new Uint8Array([9]));
    expect(calls).toHaveLength(1);
    expect(calls[0]?.action).toBe("screenshot");
    expect(calls[0]?.options.browser).toBe("kitesurf");
  });

  test("retries a transient binding failure once, with a warning", async () => {
    outcomes = [new Error(""), okImage(9)];
    expect(await screenshotBytes()).toEqual(new Uint8Array([9]));
    expect(calls).toHaveLength(2);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  test("retries a 429 answer once, with a warning", async () => {
    outcomes = [new Response("slow down", { status: 429 }), okImage(7)];
    expect(await screenshotBytes()).toEqual(new Uint8Array([7]));
    expect(calls).toHaveLength(2);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  test("gives up after one retry when Browser Run keeps failing", async () => {
    outcomes = [new Error(""), new Error("")];
    await expect(screenshotBytes()).rejects.toThrow();
    expect(calls).toHaveLength(2);
  });

  test("rejects with the last status when 5xx answers exhaust the retry", async () => {
    outcomes = [
      new Response("broken", { status: 500 }),
      new Response("still broken", { status: 503 }),
    ];
    await expect(screenshotBytes()).rejects.toThrow("Browser Run returned 503");
    expect(calls).toHaveLength(2);
  });

  test("does not retry a 4xx answer other than 429", async () => {
    outcomes = [new Response("bad options", { status: 400 })];
    await expect(screenshotBytes()).rejects.toThrow("Browser Run returned 400");
    expect(calls).toHaveLength(1);
  });
});

describe("renderer marker", () => {
  test("recognizes the user agent Mosaic's own screenshots send", async () => {
    await takeScreenshot("https://example.com/");
    const { userAgent } = calls[0].options as { userAgent: string };
    expect(userAgent).toContain("Mozilla/5.0");
    expect(userAgent).toContain("Chrome/");
    const request = new Request("https://mosaic.example/use", {
      headers: { "User-Agent": `${userAgent} Chromium/140` },
    });
    expect(isMosaicRendererRequest(request)).toBe(true);
  });

  test("recognizes Mosaic's own page fetches", () => {
    const request = new Request("https://mosaic.example/use", {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; MosaicBot/1.0; +https://mosaic.example/)",
      },
    });
    expect(isMosaicRendererRequest(request)).toBe(true);
  });

  test("keeps ordinary and metadata-free public requests usable", () => {
    const request = new Request("https://mosaic.example/use");
    expect(isMosaicRendererRequest(request)).toBe(false);
  });
});
