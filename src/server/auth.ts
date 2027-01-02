/**
 * Better Auth: sign-in by emailed code, with accounts and sessions in D1
 * (`migrations/0007_better_auth.sql`). `src/routes/api.auth.$.ts` serves its
 * endpoints and `getSessionUser()` answers who is signed in.
 */

import { hasSessionCookie } from "@/lib/auth";
import {
  SIGN_IN_CODE_LENGTH,
  SIGN_IN_CODE_TTL_MINUTES,
  signUpsOpen,
} from "@/lib/constants";
import { requestClientKey, userClientKey } from "@/server/generation-usage";
import { sendSignInEmail } from "@/server/sign-in-email";
import {
  canSendCode,
  reserveInboxCode,
  reserveServiceSend,
} from "@/server/sign-in-limits";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { emailOTP } from "better-auth/plugins/email-otp";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { env, waitUntil } from "cloudflare:workers";
import { z } from "zod";

const DAY_SECONDS = 24 * 60 * 60;
const SEND_CODE_PATH = "/email-otp/send-verification-otp";
const SIGN_IN_PATH = "/sign-in/email-otp";

const codeRequest = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  type: z.literal("sign-in"),
});

/**
 * Gives `OWNER_EMAIL` an account when it first asks for a code, so whoever
 * deploys their own copy can sign in while sign-ups are closed. Only the
 * emailed code signs in, so asking for one proves nothing.
 */
async function ensureOwner(db: D1Database, email: string): Promise<void> {
  if (email !== env.OWNER_EMAIL?.trim().toLowerCase()) return;
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO "user" ("id", "name", "email", "emailVerified", "createdAt", "updatedAt") VALUES (?, '', ?, 1, ?, ?) ON CONFLICT DO NOTHING`,
    )
    .bind(crypto.randomUUID(), email, now, now)
    .run();
}

function createAuth(baseURL: string, db: D1Database) {
  /** Set below; the hook that calls it only runs on requests. */
  let sendCode: (email: string) => Promise<unknown>;

  const auth = betterAuth({
    baseURL,
    secret: env.BETTER_AUTH_SECRET,
    database: db,
    telemetry: { enabled: false },
    session: {
      // Renewed at most once a day while in use.
      expiresIn: 30 * DAY_SECONDS,
      updateAge: DAY_SECONDS,
      // A signed copy in a cookie answers most checks without D1, whose
      // primary is in APAC. A session revoked elsewhere can outlive its row
      // by this long.
      cookieCache: { enabled: true, maxAge: 5 * 60 },
    },
    user: {
      deleteUser: {
        enabled: true,
        beforeDelete: async (user) => {
          await db.batch([
            db.prepare("DELETE FROM sites WHERE user_id = ?").bind(user.id),
            db
              .prepare("DELETE FROM generation_budgets WHERE budget_key = ?")
              .bind(userClientKey(user.id)),
          ]);
        },
      },
    },
    rateLimit: { enabled: true, storage: "database" },
    advanced: {
      // Both checks are on by default, but Better Auth turns them off under
      // NODE_ENV=test. Setting them keeps tests on what production runs.
      disableOriginCheck: false,
      disableCSRFCheck: false,
      // Compares the tables with the config on first use. Dev and tests catch
      // a missing migration that way; production skips the extra D1 reads.
      database: { validateSchema: !import.meta.env.PROD },
      // Cloudflare sets this header itself, so clients can't spoof it.
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
      backgroundTasks: { handler: waitUntil },
    },
    hooks: {
      // Answers a code request before looking the account up, and does the
      // rest in the background. Otherwise the response time would show which
      // emails have an account. Runs after the per-IP limit.
      before: createAuthMiddleware(async (ctx) => {
        // `sendCode` comes back through here without a request.
        if (ctx.path !== SEND_CODE_PATH || !ctx.request) return;
        const input = codeRequest.safeParse(ctx.body);
        if (!input.success) {
          throw new APIError("BAD_REQUEST", {
            code: "INVALID_EMAIL",
            message: "Invalid email",
          });
        }
        const { email } = input.data;
        if (
          !(await reserveInboxCode(db, email, requestClientKey(ctx.request)))
        ) {
          throw new APIError("TOO_MANY_REQUESTS", {
            code: "TOO_MANY_CODES",
            message: "Too many codes requested for this email.",
          });
        }
        waitUntil(
          (async () => {
            await ensureOwner(db, email);
            if (!(await canSendCode(db, email))) {
              console.error(
                "Sign-in code skipped: daily service limit reached",
              );
              return;
            }
            await sendCode(email);
          })().catch((error: unknown) => {
            console.error("Failed to send a sign-in code:", error);
          }),
        );
        return ctx.json({ success: true });
      }),
    },
    plugins: [
      emailOTP({
        otpLength: SIGN_IN_CODE_LENGTH,
        expiresIn: SIGN_IN_CODE_TTL_MINUTES * 60,
        allowedAttempts: 3,
        storeOTP: "hashed",
        disableSignUp: !signUpsOpen,
        sendVerificationOTP: async ({ email, otp, type }) => {
          if (type !== "sign-in") return;
          if (!(await reserveServiceSend(db, email))) {
            console.error("Sign-in email skipped: daily service limit reached");
            return;
          }
          await sendSignInEmail(email, otp);
        },
      }),
      // Last: passes cookies set by `getSession()` to Start's response.
      tanstackStartCookies(),
    ],
  });
  sendCode = (email) =>
    auth.api.sendVerificationOTP({ body: { email, type: "sign-in" } });
  return auth;
}

type Auth = ReturnType<typeof createAuth>;

let cached: { origin: string; db: D1Database; auth: Auth } | undefined;

/**
 * The auth instance for the origin a request came in on. Cloudflare routes
 * only this Worker's own hostnames here, so the origin is trustworthy, and
 * production, previews, and dev need no list of allowed hosts.
 */
function authFor(request: Request): Auth {
  const { origin } = new URL(request.url);
  if (cached?.origin !== origin || cached.db !== env.DB) {
    cached = { origin, db: env.DB, auth: createAuth(origin, env.DB) };
  }
  return cached.auth;
}

/**
 * The signed-in user, or `null`. Answers without a session cookie never touch
 * Better Auth or D1, so signed-out pages work whatever state those are in.
 */
export async function getSessionUser(
  request: Request,
): Promise<{ id: string; email: string } | null> {
  if (!hasSessionCookie(request.headers.get("Cookie"))) return null;
  const session = await authFor(request).api.getSession({
    headers: request.headers,
  });
  return session && { id: session.user.id, email: session.user.email };
}

/**
 * The Better Auth endpoints Mosaic uses. The rest (profile updates, email
 * changes, session lists) stay unreachable.
 */
const AUTH_ENDPOINTS = new Set([
  SEND_CODE_PATH,
  SIGN_IN_PATH,
  "/sign-out",
  "/delete-user",
]);

async function withoutCodeState(response: Response): Promise<Response> {
  const text = await response.text();
  if (!/"(?:TOO_MANY_ATTEMPTS|OTP_EXPIRED|INVALID_OTP)"/.test(text)) {
    return new Response(text, response);
  }
  return Response.json(
    { code: "INVALID_OTP", message: "Invalid OTP" },
    { status: 400 },
  );
}

export async function handleAuthRequest(request: Request): Promise<Response> {
  if (request.method !== "POST") {
    return Response.json(
      { message: "Method not allowed" },
      { status: 405, headers: { Allow: "POST" } },
    );
  }
  const path = new URL(request.url).pathname.replace(/^\/api\/auth/, "");
  if (!AUTH_ENDPOINTS.has(path)) {
    return Response.json({ message: "Not found" }, { status: 404 });
  }
  const response = await authFor(request).handler(request);
  // Only an email with an account can use up a code's tries or let one
  // expire, so every refused code gets the same answer.
  const copy =
    path === SIGN_IN_PATH && [400, 403].includes(response.status)
      ? await withoutCodeState(response)
      : new Response(response.body, response);
  copy.headers.set("Cache-Control", "private, no-store");
  return copy;
}
