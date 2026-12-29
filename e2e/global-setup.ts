import { chromium, type FullConfig } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { stubOutsideRequests, visualPages } from "./visual-pages";

export default async function globalSetup(config: FullConfig) {
  const wrangler = (...args: string[]) =>
    execFileSync("bunx", ["wrangler", ...args], { stdio: "inherit" });

  // Each wrangler process takes a second or two to start, so the cleanup
  // statements share one call.
  wrangler("d1", "migrations", "apply", "DB", "--local");
  wrangler(
    "d1",
    "execute",
    "DB",
    "--local",
    "--command",
    [
      // Demo budgets persist in local D1 across runs; reset them so repeated
      // local runs don't hit the daily cap and get the example-image fallback.
      "DELETE FROM generation_budgets;",
      // Sign-in limits persist the same way.
      "DELETE FROM rateLimit;",
      "DELETE FROM sign_in_code_limits;",
      // Specs add their own accounts and sites (e2e/sign-in.ts).
      "DELETE FROM sites WHERE url_base LIKE 'e2e-%.example.com';",
      "DELETE FROM global_images WHERE hostname LIKE 'e2e-%.example.com';",
      `DELETE FROM "user" WHERE email LIKE 'e2e-%@example.com';`,
    ].join(" "),
  );

  if (process.env.MOSAIC_VISUAL === "1") {
    // Playwright starts the dev server before this runs. Opening every page
    // once makes Vite compile its modules now, so the parallel visual specs
    // don't race the first compiles.
    const browser = await chromium.launch();
    const page = await browser.newPage();
    await stubOutsideRequests(page);
    for (const { path } of visualPages) {
      await page.goto(new URL(path, config.webServer?.url).toString(), {
        waitUntil: "networkidle",
      });
    }
    await browser.close();
  }
}
