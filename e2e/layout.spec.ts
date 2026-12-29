import { expect, test, type Locator, type Page } from "@playwright/test";
import { waitForHydration } from "./hydration";
import { addSite, addUser, signIn } from "./sign-in";

/** Waits out transitions, such as a resized button's padding. */
async function settle(page: Page) {
  await page.evaluate(async () => {
    const running = document
      .getAnimations()
      .filter(({ effect }) => effect?.getTiming().iterations !== Infinity);
    await Promise.allSettled(running.map(({ finished }) => finished));
  });
}

async function settledBox(locator: Locator) {
  await settle(locator.page());
  return locator.evaluate((element) => {
    const { left, right, top, bottom } = element.getBoundingClientRect();
    return { left, right, top, bottom };
  });
}

test("phones never scroll sideways", async ({ page }) => {
  await page.goto("/");
  for (const width of [320, 360, 375, 390, 412, 430, 480]) {
    await page.setViewportSize({ width, height: 800 });
    await settle(page);
    const { scrollWidth, headerRight } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      headerRight: document
        .querySelector(".site-header .actions")
        ?.getBoundingClientRect().right,
    }));
    expect.soft(scrollWidth, `page at ${width}px`).toBeLessThanOrEqual(width);
    // The header keeps its side padding too.
    expect
      .soft(headerRight, `header at ${width}px`)
      .toBeLessThanOrEqual(width - 16);
  }
});

test("menus line up with their button and long hostnames stay in their field", async ({
  page,
}) => {
  const hostname = `e2e-a-rather-long-hostname-${Date.now()}.example.com`;
  const email = await addUser("layout");
  await addSite(email, hostname);
  await signIn(page, email);
  await waitForHydration(page, "main button");

  const avatar = page.getByRole("button", { name: "Open account menu" });
  await avatar.click();
  const accountMenu = await settledBox(
    page.getByRole("menu", { name: "Open account menu" }),
  );
  const avatarBox = await settledBox(avatar);
  expect.soft(accountMenu.right).toBeCloseTo(avatarBox.right, 0);
  expect.soft(accountMenu.top).toBeCloseTo(avatarBox.bottom + 4, 0);
  await page.keyboard.press("Escape");

  // Too close to the edge to line up on a phone, so it stops 8px short of it.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Actions" }).click();
  const rowMenu = await settledBox(page.getByRole("menu", { name: "Actions" }));
  expect.soft(rowMenu.right).toBeCloseTo(390 - 8, 0);
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Get code" }).click();
  const input = page.getByRole("dialog").getByLabel("Page");
  // Focused once the dialog is open. Measured in one go, so nothing moves
  // between the three boxes.
  await expect(input).toBeFocused();
  await settle(page);
  const { field, prefix, typing } = await input.evaluate((element) => {
    const box = (target: Element) => {
      const { top, bottom, width } = target.getBoundingClientRect();
      return { top, bottom, width };
    };
    const group = element.parentElement!;
    return {
      field: box(group),
      prefix: box(group.querySelector("span")!),
      typing: box(element),
    };
  });
  expect.soft(prefix.top).toBeGreaterThanOrEqual(field.top);
  expect.soft(prefix.bottom).toBeLessThanOrEqual(field.bottom);
  expect.soft(typing.width).toBeGreaterThan(120);
});
