import { afterEach, describe, expect, mock, test } from "bun:test";
import {
  getRouteAuth,
  hasSessionCookie,
  rememberRouteAuth,
  sanitizeRedirectPath,
} from "./auth";

const signedIn = { userId: "user_1", email: "a@example.com" };
const signedOut = { userId: null, email: null };
const fetchRouteAuth = mock(async () => signedIn);
mock.module("@/server/route-auth", () => ({ fetchRouteAuth }));

const globals = globalThis as { window?: unknown };

afterEach(() => {
  delete globals.window;
  rememberRouteAuth(signedIn);
  fetchRouteAuth.mockClear();
});

describe("getRouteAuth", () => {
  test("asks the server unless the browser knows it's signed out", async () => {
    globals.window = {};
    rememberRouteAuth(signedIn);
    expect(await getRouteAuth()).toEqual(signedIn);
    expect(fetchRouteAuth).toHaveBeenCalledTimes(1);

    rememberRouteAuth(signedOut);
    expect(await getRouteAuth()).toEqual(signedOut);
    expect(fetchRouteAuth).toHaveBeenCalledTimes(1);
  });

  test("never reuses one visitor's answer on the server", async () => {
    rememberRouteAuth(signedOut);
    expect(await getRouteAuth()).toEqual(signedIn);
  });
});

test("hasSessionCookie matches only the session cookie", () => {
  for (const cookie of [
    "better-auth.session_token=a.b",
    "theme=dark; __Secure-better-auth.session_token=a.b",
  ]) {
    expect(hasSessionCookie(cookie)).toBe(true);
  }
  for (const cookie of [
    null,
    "",
    "theme=dark",
    "x=better-auth.session_token",
    "__session=abc",
  ]) {
    expect(hasSessionCookie(cookie)).toBe(false);
  }
});

test("sanitizeRedirectPath keeps only paths on this site", () => {
  expect(sanitizeRedirectPath("/dashboard?a=1#b")).toBe("/dashboard?a=1#b");
  for (const url of [
    undefined,
    "",
    "https://evil.example",
    "//evil.example",
    "javascript:alert(1)",
    "/.//evil.example",
    "/..//evil.example",
  ]) {
    expect(sanitizeRedirectPath(url)).toBe("/dashboard");
  }
  // Browsers read a backslash as a slash; only the path survives.
  expect(sanitizeRedirectPath("/\\evil.example/a")).toBe("/a");
});
