import { expect, test, type Locator } from "@playwright/test";
import { waitForHydration } from "./hydration";
import { addSite, addUser, signIn } from "./sign-in";

/** Left, right, top, and bottom once nothing on the page is moving. */
async function settledBox(locator: Locator) {
  // The element may sit in a dialog or menu that is still growing in.
  await locator.evaluate(async () => {
    const running = document
      .getAnimations()
      .filter(({ effect }) => effect?.getTiming().iterations !== Infinity);
    await Promise.allSettled(running.map(({ finished }) => finished));
  });
  return locator.evaluate((element) => {
    const { left, right, top, bottom } = element.getBoundingClientRect();
    return { left, right, top, bottom };
  });
}

test("phones never scroll sideways", async ({ page }) => {
  await page.goto("/");
  for (const width of [320, 360, 375, 390, 412, 430, 480]) {
    await page.setViewportSize({ width, height: 800 });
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
  const field = await settledBox(input.locator(".."));
  const prefix = await settledBox(input.locator("..").locator("span"));
  expect.soft(prefix.top).toBeGreaterThanOrEqual(field.top);
  expect.soft(prefix.bottom).toBeLessThanOrEqual(field.bottom);
  const typing = await settledBox(input);
  expect.soft(typing.right - typing.left).toBeGreaterThan(120);
});
