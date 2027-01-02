import { createTestD1 } from "@/testing/d1";
import {
  resetWorkerRuntime,
  settleBackgroundWork,
  testEnv,
} from "@/testing/worker-runtime";
import type { Database } from "bun:sqlite";
import { beforeEach, describe, expect, test } from "bun:test";
import { getSessionUser, handleAuthRequest } from "./auth";
import { insertSite } from "./db";
import {
  RESERVED_FOR_FIRST_CODES,
  SIGN_IN_CODE_LIMITS,
} from "./sign-in-limits";

const origin = "https://mosaic.example";
const email = "ada@example.com";
type Sent = { to: string; from: unknown; subject: string; text: string };

let sqlite: Database;
let sent: Sent[];
let nextIp: number;

function addUser(id: string, address: string) {
  const now = new Date().toISOString();
  sqlite.run(
    `INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, '', ?, 1, ?, ?)`,
    [id, address, now, now],
  );
}

beforeEach(async () => {
  resetWorkerRuntime();
  const d1 = await createTestD1();
  sqlite = d1.sqlite;
  sent = [];
  nextIp = 1;
  Object.assign(testEnv, {
    DB: d1.db,
    BETTER_AUTH_SECRET: "test-secret-that-is-at-least-32-characters",
    AUTH_EMAIL_FROM: "login@mosaic.example",
    EMAIL: { send: async (message: Sent) => void sent.push(message) },
  });
  addUser("user_owner", email);
});

/** Each call comes from its own address unless `ip` is given. */
async function post(
  path: string,
  body: object = {},
  {
    cookie,
    ip,
    from = origin,
  }: { cookie?: string; ip?: string; from?: string } = {},
) {
  const response = await handleAuthRequest(
    new Request(`${origin}/api/auth${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: from,
        "CF-Connecting-IP": ip ?? `203.0.113.${nextIp++}`,
        ...(cookie ? { Cookie: cookie } : {}),
      },
      body: JSON.stringify(body),
    }),
  );
  await settleBackgroundWork();
  return response;
}

const requestCode = (address = email, options?: Parameters<typeof post>[2]) =>
  post(
    "/email-otp/send-verification-otp",
    { email: address, type: "sign-in" },
    options,
  );

const lastCode = () => sent.at(-1)!.subject.slice(0, 6);

const cookiesOf = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");

async function signIn(address = email) {
  expect((await requestCode(address)).status).toBe(200);
  const response = await post("/sign-in/email-otp", {
    email: address,
    otp: lastCode(),
  });
  expect(response.status).toBe(200);
  return { response, cookie: cookiesOf(response) };
}

const sessionUser = (cookie: string) =>
  getSessionUser(new Request(origin, { headers: { Cookie: cookie } }));

const count = (table: string) =>
  (sqlite.query(`SELECT count(*) AS n FROM ${table}`).get() as { n: number }).n;

describe("signing in", () => {
  test("an imported account keeps its id", async () => {
    const { response, cookie } = await signIn();
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    for (const setCookie of response.headers.getSetCookie()) {
      expect(setCookie).toMatch(/HttpOnly/i);
      expect(setCookie).toMatch(/Secure/i);
      expect(setCookie).toMatch(/SameSite=Lax/i);
    }
    expect(await sessionUser(cookie)).toEqual({ id: "user_owner", email });
    expect(await sessionUser("")).toBeNull();
  });

  test("puts the code first in the subject and stores only its hash", async () => {
    await requestCode();
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe(email);
    expect(sent[0].from).toEqual({
      email: "login@mosaic.example",
      name: "Mosaic",
    });
    expect(sent[0].subject).toMatch(/^\d{6} is your Mosaic sign-in code$/);
    expect(sent[0].text).toContain(lastCode());
    const { value } = sqlite.query("SELECT value FROM verification").get() as {
      value: string;
    };
    expect(value).not.toContain(lastCode());
  });

  test("a code works once and only three wrong tries are allowed", async () => {
    await signIn();
    const reused = await post("/sign-in/email-otp", { email, otp: lastCode() });
    expect(reused.status).toBe(400);

    await requestCode();
    const code = lastCode();
    const wrong = code === "000000" ? "000001" : "000000";
    for (let attempt = 0; attempt < 3; attempt++) {
      const response = await post("/sign-in/email-otp", { email, otp: wrong });
      expect(response.status).toBe(400);
    }
    const locked = await post("/sign-in/email-otp", { email, otp: code });
    expect(locked.status).toBe(400);
  });

  test("refused codes don't show which emails have an account", async () => {
    const answers = async (address: string) => {
      const seen: unknown[] = [];
      const guess = async () => {
        const response = await post("/sign-in/email-otp", {
          email: address,
          otp: "abcdef",
        });
        seen.push([response.status, await response.json()]);
      };
      await requestCode(address);
      for (let attempt = 0; attempt < 4; attempt++) await guess();
      await requestCode(address);
      sqlite.run("UPDATE verification SET expiresAt = ?", [
        new Date(Date.now() - 1000).toISOString(),
      ]);
      await guess();
      return seen;
    };
    expect(await answers(email)).toEqual(await answers("no@example.com"));
  });

  test("answers a code request before looking the account up", async () => {
    // The lookups hang, as if D1 were slow; the answer must not wait.
    const { DB: db } = testEnv as { DB: D1Database };
    const release: (() => void)[] = [];
    const hang = <T extends object>(statement: T): T =>
      new Proxy(statement, {
        get(target, name) {
          const value = Reflect.get(target, name);
          if (typeof value !== "function") return value;
          return (...args: unknown[]) => {
            if (name === "bind") return hang(value.apply(target, args));
            return new Promise<void>((done) => release.push(done)).then(() =>
              value.apply(target, args),
            );
          };
        },
      });
    await requestCode("warm-up@example.com");
    testEnv.DB = new Proxy(db, {
      get(target, name) {
        if (name !== "prepare") return Reflect.get(target, name);
        return (sql: string) => {
          const statement = target.prepare(sql);
          return /"(?:user|verification)"/.test(sql)
            ? hang(statement)
            : statement;
        };
      },
    });
    const pending = handleAuthRequest(
      new Request(`${origin}/api/auth/email-otp/send-verification-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: origin },
        body: JSON.stringify({ email, type: "sign-in" }),
      }),
    );
    const winner = await Promise.race([
      pending.then(({ status }) => status),
      new Promise((done) => setTimeout(() => done("waited"), 500)),
    ]);
    expect(winner).toBe(200);
    // The work did start, and is what hangs.
    for (let i = 0; release.length === 0 && i < 50; i++) await Bun.sleep(10);
    expect(release.length).toBeGreaterThan(0);
    testEnv.DB = db;
    for (const done of release) done();
  });

  test("refuses something that isn't an email", async () => {
    const response = await requestCode("not-an-email");
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "INVALID_EMAIL" });
  });

  test("an unknown email looks the same but gets no email or account", async () => {
    const known = await requestCode();
    const unknown = await requestCode("stranger@example.com");
    expect(unknown.status).toBe(known.status);
    expect(await unknown.json()).toEqual(await known.json());
    expect(sent.map(({ to }) => to)).toEqual([email]);
    expect(count('"user"')).toBe(1);
  });

  test("refuses requests another site makes with the user's cookies", async () => {
    const { cookie } = await signIn();
    const response = await post(
      "/delete-user",
      {},
      { cookie, from: "https://evil.example" },
    );
    expect(response.status).toBe(403);
    expect(count('"user"')).toBe(1);
  });
});

describe("limits", () => {
  test("one inbox gets a few codes an hour, whatever address asks", async () => {
    const { max } = SIGN_IN_CODE_LIMITS["inbox-hour"];
    const responses = await Promise.all(
      Array.from({ length: max + 3 }, () => requestCode()),
    );
    expect(responses.filter(({ status }) => status === 200)).toHaveLength(max);
    expect(sent).toHaveLength(max);

    // Another spelling is the same inbox, and other inboxes are unaffected.
    const refused = await requestCode(email.toUpperCase());
    expect(refused.status).toBe(429);
    expect(await refused.json()).toMatchObject({ code: "TOO_MANY_CODES" });
    expect((await requestCode("bob@example.com")).status).toBe(200);
  });

  test("a stranger on one network can't use up an inbox's codes", async () => {
    const { max } = SIGN_IN_CODE_LIMITS["requester-hour"];
    const statuses: number[] = [];
    for (let i = 0; i < max + 2; i++) {
      const { status } = await requestCode(email, { ip: `2001:db8::${i + 1}` });
      statuses.push(status);
      // Better Auth's own limit per minute isn't what this tests.
      sqlite.run('DELETE FROM "rateLimit"');
    }
    expect(statuses).toEqual([200, 200, 200, 429, 429]);
    expect((await requestCode()).status).toBe(200);

    // Nor by coming back every hour.
    const nextHour = () =>
      sqlite.run(
        "UPDATE sign_in_code_limits SET window_start = window_start - 3600000 WHERE scope LIKE '%-hour'",
      );
    for (let hour = 0; hour < 10; hour++) {
      nextHour();
      for (let i = 0; i < max; i++) {
        await requestCode(email, { ip: "2001:db8::1" });
        sqlite.run('DELETE FROM "rateLimit"');
      }
    }
    expect(sent).toHaveLength(SIGN_IN_CODE_LIMITS["requester-day"].max + 1);
    expect((await requestCode()).status).toBe(200);
  });

  test("refused requests don't use up the inbox's day", async () => {
    const { max } = SIGN_IN_CODE_LIMITS["inbox-hour"];
    for (let i = 0; i < 25; i++) await requestCode();
    expect(
      sqlite
        .query(
          "SELECT count FROM sign_in_code_limits WHERE scope = 'inbox-day'",
        )
        .get(),
    ).toEqual({ count: max });

    // The next hour has room again.
    sqlite.run(
      "UPDATE sign_in_code_limits SET window_start = window_start - 3600000 WHERE scope = 'inbox-hour'",
    );
    expect((await requestCode()).status).toBe(200);
  });

  test("an unknown inbox is limited the same way", async () => {
    const { max } = SIGN_IN_CODE_LIMITS["inbox-hour"];
    for (let i = 0; i < max; i++) await requestCode("stranger@example.com");
    expect((await requestCode("stranger@example.com")).status).toBe(429);
  });

  test("repeat codes leave emails for other accounts' first code", async () => {
    addUser("user_other", "bob@example.com");
    const { max, windowMs } = SIGN_IN_CODE_LIMITS["service-day"];
    sqlite.run(
      "INSERT INTO sign_in_code_limits (scope, limit_key, window_start, count) VALUES ('service-day', 'service', ?, ?)",
      [
        Math.floor(Date.now() / windowMs) * windowMs,
        max - RESERVED_FOR_FIRST_CODES - 2,
      ],
    );
    for (let i = 0; i < 4; i++) await requestCode();
    expect(sent).toHaveLength(2);
    await requestCode("bob@example.com");
    expect(sent.map(({ to }) => to)).toEqual([email, email, "bob@example.com"]);

    // A refused repeat leaves the code from the first email working.
    expect((await requestCode("bob@example.com")).status).toBe(200);
    expect(sent).toHaveLength(3);
    const signedIn = await post("/sign-in/email-otp", {
      email: "bob@example.com",
      otp: lastCode(),
    });
    expect(signedIn.status).toBe(200);
  });

  test("requests at the same moment still get a reserved first code", async () => {
    const { max, windowMs } = SIGN_IN_CODE_LIMITS["service-day"];
    sqlite.run(
      "INSERT INTO sign_in_code_limits (scope, limit_key, window_start, count) VALUES ('service-day', 'service', ?, ?)",
      [
        Math.floor(Date.now() / windowMs) * windowMs,
        max - RESERVED_FOR_FIRST_CODES,
      ],
    );
    await Promise.all([requestCode(), requestCode()]);
    expect(sent.length).toBeGreaterThan(0);
  });

  test("stops sending at the service's daily limit", async () => {
    const { max, windowMs } = SIGN_IN_CODE_LIMITS["service-day"];
    sqlite.run(
      "INSERT INTO sign_in_code_limits (scope, limit_key, window_start, count) VALUES ('service-day', 'service', ?, ?)",
      [Math.floor(Date.now() / windowMs) * windowMs, max - 1],
    );
    addUser("user_other", "bob@example.com");
    await requestCode();
    await requestCode("bob@example.com");
    expect(sent.map(({ to }) => to)).toEqual([email]);
  });

  test("one address gets three requests a minute", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 4; i++) {
      const { status } = await requestCode(`user${i}@example.com`, {
        ip: "198.51.100.1",
      });
      statuses.push(status);
    }
    expect(statuses).toEqual([200, 200, 200, 429]);
  });
});

describe("account menu", () => {
  test("signing out ends the session", async () => {
    const { cookie } = await signIn();
    const response = await post("/sign-out", {}, { cookie });
    expect(response.status).toBe(200);
    expect(count("session")).toBe(0);
  });

  test("deleting an account removes its websites and nobody else's", async () => {
    addUser("user_other", "bob@example.com");
    sqlite.run(
      "INSERT INTO sites (user_id, url_base) VALUES ('user_owner', 'a.example'), ('user_other', 'b.example')",
    );
    sqlite.run(
      "INSERT INTO generation_budgets (scope, budget_key, window_start, count) VALUES ('production-client', 'user:user_owner', 0, 1)",
    );
    const { cookie } = await signIn();
    expect((await post("/delete-user", {}, { cookie })).status).toBe(200);
    expect(sqlite.query('SELECT id FROM "user"').all()).toEqual([
      { id: "user_other" },
    ]);
    expect(sqlite.query("SELECT url_base FROM sites").all()).toEqual([
      { url_base: "b.example" },
    ]);
    expect(count("generation_budgets")).toBe(0);

    // Another device's cookie copy lasts five more minutes, but can't leave
    // a website behind.
    const { DB: db } = testEnv as { DB: D1Database };
    expect(await insertSite(db, "user_owner", "c.example")).toBe(false);
    expect(await insertSite(db, "user_other", "c.example")).toBe(true);
    expect(await insertSite(db, "user_other", "c.example")).toBe(false);
    expect(count("session")).toBe(0);
  });

  test("an old sign-in must be renewed before deleting", async () => {
    const { cookie } = await signIn();
    const old = new Date(Date.now() - 2 * 86_400_000).toISOString();
    sqlite.run("UPDATE session SET createdAt = ?", [old]);
    // Without the five-minute cookie copy, which holds the old date too.
    const token = cookie
      .split("; ")
      .filter((part) => part.includes("session_token"))
      .join("; ");
    const response = await post("/delete-user", {}, { cookie: token });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "SESSION_EXPIRED" });
    expect(count('"user"')).toBe(1);
  });
});

describe("the owner of a copy", () => {
  const owner = "owner@example.com";
  const requestCode = async (address: string) => {
    await post("/email-otp/send-verification-otp", {
      email: address,
      type: "sign-in",
    });
    await settleBackgroundWork();
  };
  const accounts = () =>
    sqlite.query(`SELECT email FROM "user" ORDER BY email`).values().flat();

  test("gets an account and a code while sign-ups are closed", async () => {
    testEnv.OWNER_EMAIL = " Owner@Example.com ";
    await requestCode(owner);
    await requestCode(owner);
    expect(accounts()).toEqual([email, owner]);
    expect(sent.map(({ to }) => to)).toEqual([owner, owner]);
  });

  test("is nobody else, and nobody when unset", async () => {
    testEnv.OWNER_EMAIL = owner;
    await requestCode("stranger@example.com");
    delete testEnv.OWNER_EMAIL;
    await requestCode(owner);
    expect(accounts()).toEqual([email]);
    expect(sent).toHaveLength(0);
  });
});

test("signed-out visitors need neither Better Auth nor D1", async () => {
  testEnv.DB = {
    batch: () => {},
    exec: () => {},
    prepare: () => {
      throw new Error("D1 was asked");
    },
  };
  delete testEnv.BETTER_AUTH_SECRET;
  expect(await sessionUser("theme=dark")).toBeNull();
});

test("endpoints Mosaic doesn't use stay closed", async () => {
  const { cookie } = await signIn();
  for (const path of [
    "/update-user",
    "/change-email",
    "/sign-up/email",
    "/sign-in/email",
    "/email-otp/verify-email",
    "/list-sessions",
    "/%64elete-user",
    "/delete-user/callback",
  ]) {
    const response = await post(path, { name: "x" }, { cookie });
    expect(response.status, path).toBe(404);
  }
});

test("only sign-in codes are sent", async () => {
  await post("/email-otp/send-verification-otp", {
    email,
    type: "forget-password",
  });
  expect(sent).toHaveLength(0);
});
