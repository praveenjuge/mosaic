import { expect, test, type Page } from "@playwright/test";
import { waitForHydration } from "./hydration";
import { addSite, addUser, signIn } from "./sign-in";
import {
  stubOutsideRequests,
  stubStoredImages,
  visualPages,
} from "./visual-pages";

// Pixel baselines for the signed-out pages and the dashboard. Rendering differs between Chromium
// builds and font stacks, so these only run inside the pinned Playwright
// image: `bun run test:visual` (and `:update` after an intended UI change).
// Baselines live in e2e/__screenshots__/.

async function useTheme(page: Page, theme: "light" | "dark") {
  // The app ignores the browser's color scheme and reads next-themes' key.
  await page.addInitScript((value) => {
    globalThis.localStorage.setItem("theme", value);
  }, theme);
}

/** Waits for fonts and hides what isn't part of the app. */
async function settle(page: Page) {
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  // The dev server's router devtools toggle renders in a shadow root that
  // page CSS can't reach, so hide its host instead.
  await page.locator(".TanStackRouterDevtools").evaluate((element) => {
    const root = element.getRootNode();
    const host = root instanceof ShadowRoot ? root.host : element;
    (host as HTMLElement).style.display = "none";
  });
  // The footer year comes from the server clock, and its width varies, which
  // would resize the mask over it. Show the baselines' year every year.
  await page.getByText(/© \d{4}/).evaluateAll((elements) => {
    for (const { childNodes } of elements) {
      for (const node of childNodes) {
        if (/^\d{4}$/.test(node.nodeValue ?? "")) node.nodeValue = "2026";
      }
    }
  });
}

async function open(page: Page, path: string, theme: "light" | "dark") {
  await stubOutsideRequests(page);
  await useTheme(page, theme);
  await page.goto(path);
  await settle(page);
}

/** Signs in to an account of its own and stops on its dashboard. */
async function openDashboard(
  page: Page,
  theme: "light" | "dark",
  sites: { hostname: string; paths: string[] }[] = [],
) {
  await stubOutsideRequests(page);
  await stubStoredImages(page);
  await useTheme(page, theme);
  const email = await addUser(`visual-${theme}`);
  for (const { hostname, paths } of sites) {
    await addSite(email, hostname, paths);
  }
  await signIn(page, email);
  await waitForHydration(page, "main button");
  // Dev never has traffic numbers, so this is the last part to load.
  if (sites.length) {
    await expect(page.locator(".skeleton")).toHaveCount(0);
  }
  await settle(page);
  return email;
}

function screenshotOptions(page: Page) {
  return {
    fullPage: true,
    mask: [page.getByText(/© \d{4}/)],
  };
}

for (const { name, path } of visualPages) {
  test(`${name} (desktop)`, async ({ page }) => {
    await open(page, path, "light");
    await expect(page).toHaveScreenshot(
      `${name}-desktop.png`,
      screenshotOptions(page),
    );
  });
}

test("home (mobile)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "/", "light");
  await expect(page).toHaveScreenshot(
    "home-mobile.png",
    screenshotOptions(page),
  );
});

test("home (dark)", async ({ page }) => {
  await open(page, "/", "dark");
  await expect(page).toHaveScreenshot("home-dark.png", screenshotOptions(page));
});

// Fixed hostnames, because the screenshots show them. Each account has its
// own list of sites, so the two themes don't collide.
const dashboardSites = [
  { hostname: "e2e-visual.example.com", paths: ["/", "/blog/a-first-post"] },
  { hostname: "e2e-a-rather-long-hostname.example.com", paths: [] },
];

for (const theme of ["light", "dark"] as const) {
  test(`dashboard (${theme})`, async ({ page }) => {
    const email = await openDashboard(page, theme, dashboardSites);
    // Soft, so one run reports every part that changed.
    const shoot = async (part: string, fullPage = false) =>
      expect.soft(page).toHaveScreenshot(`dashboard-${theme}${part}.png`, {
        ...screenshotOptions(page),
        fullPage,
        mask: [page.getByText(/© \d{4}/), page.getByText(email)],
      });

    await shoot("", true);
    await page.getByRole("button", { name: "Open account menu" }).click();
    await expect(page.getByRole("menuitem").first()).toBeFocused();
    await shoot("-account-menu");
    await page.keyboard.press("Escape");

    await page.setViewportSize({ width: 390, height: 844 });
    await shoot("-mobile", true);
    const row = page.getByRole("row").filter({ hasText: "rather-long" });
    await row.getByRole("button", { name: "Get code" }).click();
    // Its code loads on the first click.
    await expect(page.getByRole("dialog").getByLabel("Page")).toBeFocused();
    await shoot("-mobile-get-code");
  });
}

test("dashboard (no websites)", async ({ page }) => {
  await openDashboard(page, "light");
  await expect(page).toHaveScreenshot(
    "dashboard-empty.png",
    screenshotOptions(page),
  );
});
