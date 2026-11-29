import { afterEach, describe, expect, mock, test } from "bun:test";
import { getRouteAuth } from "./clerk-auth";

const fromServer = { userId: "server_answer" };
mock.module("@/server/route-auth", () => ({
  fetchRouteAuth: async () => fromServer,
}));

const user = { id: "user_1" };
const globals = globalThis as { window?: unknown; document?: unknown };

function inBrowser(clerk: unknown, cookie = "") {
  globals.window = { Clerk: clerk };
  globals.document = { cookie };
}

afterEach(() => {
  delete globals.window;
  delete globals.document;
});

describe("getRouteAuth in the browser", () => {
  test("signs in only an active Clerk session", async () => {
    inBrowser({ loaded: true, user, session: { status: "active" } });
    expect(await getRouteAuth()).toEqual({ userId: "user_1" });
  });

  test("treats a pending or missing session as signed out, like the server", async () => {
    inBrowser({ loaded: true, user, session: { status: "pending" } });
    expect(await getRouteAuth()).toEqual({ userId: null });
    inBrowser({ loaded: true, user: null, session: null });
    expect(await getRouteAuth()).toEqual({ userId: null });
  });

  test("signs out a browser with no Clerk session cookie before Clerk loads", async () => {
    for (const cookie of ["", "theme=dark", "__client_uat=0; theme=dark"]) {
      inBrowser(undefined, cookie);
      expect(await getRouteAuth()).toEqual({ userId: null });
    }
  });

  test("asks the server when a session may exist and Clerk hasn't loaded", async () => {
    for (const cookie of [
      "__session=abc",
      "__client_uat_Ab12=1700000000",
      "__clerk_db_jwt=dvb_1",
    ]) {
      inBrowser({ loaded: false, user }, cookie);
      expect(await getRouteAuth()).toBe(fromServer);
    }
  });
});
