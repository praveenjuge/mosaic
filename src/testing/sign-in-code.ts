/**
 * Recovers the code of a pending sign-in from its stored hash, for tests that
 * can't read the email. Only works because the test can read the database
 * and a six-digit code has few enough values to try. Uses `node:crypto`, so
 * it runs under Bun, Node, and Playwright alike.
 */

import { createHash } from "node:crypto";

export const signInCodeIdentifier = (email: string) => `sign-in-otp-${email}`;

/** `stored` is the row's `value`: `<hash>:<failed attempts>`. */
export function recoverSignInCode(stored: string): string {
  const hash = stored.split(":")[0];
  for (let value = 0; value < 1_000_000; value++) {
    const code = String(value).padStart(6, "0");
    if (createHash("sha256").update(code).digest("base64url") === hash) {
      return code;
    }
  }
  throw new Error("No six-digit code matches the stored hash");
}
