import { describe, expect, test } from "bun:test";
import { withSecurityHeaders } from "./security-headers";

function headers(contentType: string, vary?: string) {
  return new Headers({
    "Content-Type": contentType,
    ...(vary ? { Vary: vary } : {}),
  });
}

describe("Vary: Accept", () => {
  test("adds Accept to negotiable responses", () => {
    const responseHeaders = withSecurityHeaders(
      new Response(null, { headers: headers("text/html; charset=utf-8") }),
    ).headers;

    expect(responseHeaders.get("Vary")).toBe("Accept");
  });

  test("preserves existing Vary values", () => {
    const responseHeaders = withSecurityHeaders(
      new Response(null, { headers: headers("application/json", "Origin") }),
    ).headers;

    expect(responseHeaders.get("Vary")).toBe("Origin, Accept");
  });

  test("does not duplicate Accept with different casing", () => {
    const responseHeaders = withSecurityHeaders(
      new Response(null, {
        headers: headers("text/markdown", "Origin, accept"),
      }),
    ).headers;

    expect(responseHeaders.get("Vary")).toBe("Origin, accept");
  });

  test("keeps a wildcard Vary header unchanged", () => {
    const responseHeaders = withSecurityHeaders(
      new Response(null, { headers: headers("text/html", "*") }),
    ).headers;

    expect(responseHeaders.get("Vary")).toBe("*");
  });

  test("does not match a distinct media type containing an allowed string", () => {
    const responseHeaders = withSecurityHeaders(
      new Response(null, { headers: headers("application/json-seq") }),
    ).headers;

    expect(responseHeaders.get("Vary")).toBeNull();
  });

  test("does not vary non-negotiable assets", () => {
    const responseHeaders = withSecurityHeaders(
      new Response(null, { headers: headers("image/png") }),
    ).headers;

    expect(responseHeaders.get("Vary")).toBeNull();
  });
});

test("the CSP names no outside host", () => {
  const csp =
    withSecurityHeaders(new Response()).headers.get(
      "Content-Security-Policy",
    ) ?? "";

  expect(csp).toContain("frame-ancestors 'none'");
  // Hosts a removed service needed must not stay allowed.
  expect(csp.match(/https?:\/\/\S+/g)).toBeNull();
});
