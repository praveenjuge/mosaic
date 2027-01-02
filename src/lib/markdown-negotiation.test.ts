import { describe, expect, test } from "bun:test";
import { negotiateResponse } from "./markdown-negotiation";

const browserAccept =
  "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8";

describe("Accept negotiation for a content page", () => {
  /** Markdown, the HTML page (left to SSR), or a 406 problem document. */
  function answer(accept: string | null) {
    const response = negotiateResponse(
      new Request("https://mosaic.example/", {
        headers: accept === null ? {} : { Accept: accept },
      }),
      { "/": "# Mosaic\n" },
      "https://mosaic.example",
    );
    if (!response) return "html";
    return response.status === 406 ? "406" : "markdown";
  }

  test.each([
    ["text/markdown", "markdown"],
    ["Text/Markdown", "markdown"],
    ["text/markdown, text/html;q=0.9", "markdown"],
    // The most specific matching range sets HTML's quality.
    ["text/markdown;q=0.8, text/html;q=0, */*;q=1", "markdown"],
    ["text/markdown;q=0.5, text/html;q=0.4, */*;q=0.9", "markdown"],
    [browserAccept, "html"],
    ["*/*", "html"],
    [null, "html"],
    ["text/markdown;q=0.5, text/html;q=1", "html"],
    ["text/markdown;q=0", "406"],
    ["text/markdown;q=0.5, text/*;q=0.9", "406"],
    // A text wildcard alone makes the SSR handler answer 500.
    ["text/*", "406"],
    ["text/*;q=0, */*", "406"],
    ["application/json", "406"],
    ["text/plain", "406"],
    ["text/html;q=0, */*", "406"],
    ["text/markdown;q=.5, text/html;q=.4", "markdown"],
    // Not a quality value, so it is ignored.
    ["text/markdown;q=1., text/html;q=0.5", "markdown"],
    ["text/html;q=0x, */*;q=0", "html"],
  ] as const)("Accept %p gets %s", (accept, expected) => {
    expect(answer(accept)).toBe(expected);
  });

  test("refuses a huge quality value quickly", () => {
    const start = performance.now();
    expect(answer(`text/html;q=${"1".repeat(120_000)}x`)).toBe("html");
    expect(performance.now() - start).toBeLessThan(1_000);
  });
});

describe("negotiateResponse", () => {
  const origin = "https://mosaic.example";
  const pages = {
    "/": "# Mosaic\n",
    "/help": "# Help\n",
    "/help/hello-world": "# Hello\n",
  };

  function get(path: string, accept: string | null, method = "GET") {
    return new Request(`https://mosaic.example${path}`, {
      headers: accept === null ? {} : { Accept: accept },
      method,
    });
  }

  async function problemCode(response: Response | null) {
    return ((await response?.json()) as { code: string } | undefined)?.code;
  }

  test("serves Markdown for a content page instead of the SSR 500", async () => {
    const response = negotiateResponse(
      get("/", "text/markdown"),
      pages,
      origin,
    );

    expect(response?.status).toBe(200);
    expect(response?.headers.get("Content-Type")).toBe(
      "text/markdown; charset=utf-8",
    );
    expect(response?.headers.get("Vary")).toBe("Accept");
    expect(await response?.text()).toBe("# Mosaic\n");
  });

  test("decodes encoded paths and tolerates a trailing slash", async () => {
    for (const path of ["/help/hello%2Dworld", "/help/hello-world/"]) {
      const response = negotiateResponse(
        get(path, "text/markdown"),
        pages,
        origin,
      );
      expect(await response?.text()).toBe("# Hello\n");
    }
  });

  test("answers a useful Markdown 404 for an unknown public page", async () => {
    for (const path of [
      "/missing",
      "/help/missing",
      "/help/guides",
      "/api/x",
    ]) {
      const response = negotiateResponse(
        get(path, "text/markdown"),
        pages,
        origin,
      );
      expect(response?.status).toBe(404);
      expect(response?.headers.get("Content-Type")).toBe(
        "text/markdown; charset=utf-8",
      );
      expect(await response?.text()).toContain("https://mosaic.example/help");
    }
  });

  test("uses the configured origin for recovery links", async () => {
    const response = negotiateResponse(
      get("/missing", "text/markdown"),
      pages,
      "https://mosaic.praveenjuge.com",
    );
    const body = await response?.text();
    expect(body).toContain("https://mosaic.praveenjuge.com/help");
    expect(body).not.toContain("mosaic.example/help");
  });

  test("answers an unknown page asked for as JSON with a 404 problem", async () => {
    const response = negotiateResponse(
      get("/nope", "application/json"),
      pages,
      origin,
    );

    expect(response?.status).toBe(404);
    expect(response?.headers.get("Content-Type")).toBe(
      "application/problem+json",
    );
    expect(response?.headers.get("Vary")).toBe("Accept");
    expect(await problemCode(response)).toBe("not_found");
    expect(
      negotiateResponse(get("/api", "text/plain"), pages, origin)?.status,
    ).toBe(404);
    expect(
      negotiateResponse(get("/_missing", "text/*"), pages, origin)?.status,
    ).toBe(404);
  });

  test("answers a known page asked for as JSON with a 406 problem", async () => {
    for (const path of ["/", "/help", "/help/"]) {
      const response = negotiateResponse(
        get(path, "application/json"),
        pages,
        origin,
      );
      expect(response?.status).toBe(406);
      expect(await problemCode(response)).toBe("not_acceptable");
    }
  });

  test("sends no body for HEAD", async () => {
    const markdown = negotiateResponse(
      get("/", "text/markdown", "HEAD"),
      pages,
      origin,
    );
    expect(markdown?.status).toBe(200);
    expect(await markdown?.text()).toBe("");

    const problem = negotiateResponse(
      get("/nope", "application/json", "HEAD"),
      pages,
      origin,
    );
    expect(problem?.status).toBe(404);
    expect(await problem?.text()).toBe("");
  });

  test("leaves requests that can take HTML alone", () => {
    for (const accept of [browserAccept, "*/*", null, "text/html,*/*;q=0.8"]) {
      expect(negotiateResponse(get("/nope", accept), pages, origin)).toBeNull();
    }
  });

  test("leaves app routes, assets, and non-GET requests alone", () => {
    for (const path of [
      "/sign-in",
      "/_serverFn/abc123",
      "/llms.txt",
      "/missing.png",
    ]) {
      expect(
        negotiateResponse(get(path, "text/markdown"), pages, origin),
      ).toBeNull();
      expect(
        negotiateResponse(get(path, "application/json"), pages, origin),
      ).toBeNull();
    }
    expect(
      negotiateResponse(get("/", "text/markdown", "POST"), pages, origin),
    ).toBeNull();
  });
});
