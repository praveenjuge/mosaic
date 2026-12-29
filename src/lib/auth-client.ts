/**
 * The browser's calls to Better Auth (`src/server/auth.ts`). Plain fetches:
 * Mosaic uses four endpoints, and Better Auth's client adds about 12 KB.
 */

import { authApiPath } from "@/lib/auth";

export type AuthResult = { ok: true } | { ok: false; code: string };

async function post(path: string, body: object = {}): Promise<AuthResult> {
  try {
    const response = await fetch(`${authApiPath}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (response.ok) return { ok: true };
    const error = (await response.json().catch(() => ({}))) as {
      code?: string;
    };
    return {
      ok: false,
      code: error.code ?? (response.status === 429 ? "RATE_LIMITED" : ""),
    };
  } catch {
    return { ok: false, code: "OFFLINE" };
  }
}

export const requestSignInCode = (email: string) =>
  post("/email-otp/send-verification-otp", { email, type: "sign-in" });

export const signInWithCode = (email: string, otp: string) =>
  post("/sign-in/email-otp", { email, otp });

export const signOut = () => post("/sign-out");

/** Refused with `SESSION_EXPIRED` when the sign-in is over a day old. */
export const deleteAccount = () => post("/delete-user");

const messages: Record<string, string> = {
  INVALID_EMAIL: "Enter a valid email address.",
  INVALID_OTP:
    "That code is wrong, expired or used up. Try again or resend it.",
  TOO_MANY_CODES: "Too many codes requested for this email. Try again later.",
  RATE_LIMITED: "Too many tries. Wait a minute, then try again.",
  OFFLINE: "Couldn't reach Mosaic. Check your connection and try again.",
};

export function authErrorMessage(code: string): string {
  return messages[code] ?? "Something went wrong. Please try again.";
}
