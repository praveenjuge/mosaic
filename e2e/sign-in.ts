import { expect, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import {
  recoverSignInCode,
  signInCodeIdentifier,
} from "../src/testing/sign-in-code";
import { waitForHydration } from "./hydration";

const explorerD1 =
  "http://localhost:3000/cdn-cgi/local/explorer/api/d1/database";

/**
 * Runs SQL on local D1 through the dev server. A second process opening the
 * database (`wrangler d1 execute`) can find it locked while specs run in
 * parallel.
 */
async function localD1(sql: string): Promise<unknown[][]> {
  const databases = (await (await fetch(explorerD1)).json()) as {
    result: { uuid: string }[];
  };
  const id = databases.result[0].uuid;
  const response = await fetch(`${explorerD1}/${id}/raw`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sql }),
  });
  const body = (await response.json()) as {
    success: boolean;
    errors: unknown;
    result: { results: { rows: unknown[][] } }[];
  };
  if (!body.success) {
    throw new Error(`Local D1: ${JSON.stringify(body.errors)}`);
  }
  return body.result[0].results.rows;
}

/** Adds an account of its own for a spec and returns its email. */
export async function addUser(name: string): Promise<string> {
  const email = `e2e-${name}-${Date.now()}@example.com`;
  const sql = execFileSync("bun", ["scripts/add-user.ts", email, "--print"], {
    encoding: "utf8",
  });
  await localD1(sql);
  return email;
}

let addresses = 0;

/**
 * Gives the page an IP address of its own: Better Auth allows an address
 * three codes a minute, which parallel specs would otherwise share.
 */
export async function useOwnAddress(page: Page): Promise<void> {
  const last = [process.pid % 250, ++addresses].join(".");
  await page.setExtraHTTPHeaders({ "CF-Connecting-IP": `10.0.${last}` });
}

/**
 * Signs in through the form. No email leaves the machine, so the code is
 * worked out from its hash in local D1. Ends on the dashboard.
 */
export async function signIn(
  page: Page,
  email: string,
  { wrongCodeFirst = false } = {},
): Promise<void> {
  await useOwnAddress(page);
  await page.goto("/sign-in");
  await waitForHydration(page, "form");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Email me a code" }).click();
  const input = page.getByLabel("Sign-in code");
  await expect(input).toBeFocused();

  // The code is made after the response.
  let stored: unknown;
  await expect(async () => {
    [[stored]] = await localD1(
      `SELECT value FROM verification WHERE identifier = '${signInCodeIdentifier(email)}'`,
    );
  }).toPass({ timeout: 10_000 });
  const code = recoverSignInCode(String(stored));
  if (wrongCodeFirst) {
    await input.fill(code === "000000" ? "000001" : "000000");
    await expect(page.getByRole("alert")).toHaveText(
      /wrong, expired or used up/,
    );
    await expect(input).toHaveValue("");
  }
  // The form submits itself once every digit is in, spaces and all.
  await input.pressSequentially(code);
  await expect(page).toHaveURL(/\/dashboard$/);
}

/**
 * Saves a website for `email`, with one image per path. Dates are fixed and
 * long past, so the dashboard shows the same text on every run. Hostnames
 * must look like `e2e-….example.com`, which global-setup.ts clears.
 */
export async function addSite(
  email: string,
  hostname: string,
  paths: string[] = [],
): Promise<void> {
  await localD1(
    `INSERT INTO sites (user_id, url_base, created_at)
     SELECT id, '${hostname}',
       datetime('2026-01-01', (SELECT COUNT(*) FROM sites WHERE user_id = "user".id) || ' days')
     FROM "user" WHERE email = '${email}'`,
  );
  for (const [index, path] of paths.entries()) {
    const generatedAt = Date.UTC(2026, 0, 2 + index, 12);
    await localD1(
      `INSERT OR REPLACE INTO global_images
         (page_url, hostname, key, size_in_bytes, generated_at, expires_at)
       VALUES ('https://${hostname}${path}', '${hostname}',
         'global/${hostname}-${index}.jpeg', 54321, ${generatedAt}, ${generatedAt})`,
    );
  }
}
