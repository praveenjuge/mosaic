import { expect, test } from "@playwright/test";
import { waitForHydration } from "./hydration";
import { addUser, signIn } from "./sign-in";

test("signed-in users can add and delete a website", async ({ page }) => {
  const hostname = `e2e-${Date.now()}.example.com`;

  const email = await addUser("dashboard");
  await signIn(page, email);
  await page.goto("/");
  await expect(page).toHaveURL(/\/dashboard$/);

  // A new account starts from the empty state.
  await expect(
    page.getByText("Welcome to Mosaic", { exact: true }),
  ).toBeVisible();
  await waitForHydration(page, "main button");
  await page.getByLabel("Website").fill(hostname);
  await page
    .getByRole("button", { name: "Add Website & Generate OG Images" })
    .click();
  const addWebsite = page.getByRole("button", {
    name: "Add Website",
    exact: true,
  });

  const row = page.getByRole("row").filter({ hasText: hostname });
  await expect(row).toBeVisible();

  // Adding the same hostname again is refused.
  await addWebsite.click();
  const addDialog = page.getByRole("dialog");
  await addDialog.getByLabel("Website").fill(hostname);
  await addDialog.getByRole("button", { name: "Add", exact: true }).click();
  await expect(
    page.getByText("This website already exists in your list."),
  ).toBeVisible();
  await page.keyboard.press("Escape");

  // Get code builds meta tags for any page of the website.
  await row.getByRole("button", { name: "Get code" }).click();
  const codeDialog = page.getByRole("dialog");
  await codeDialog.getByLabel("Page").fill("blog/post");
  await expect(
    codeDialog
      .getByText(`use?url=https%3A%2F%2F${hostname}%2Fblog%2Fpost`)
      .first(),
  ).toBeVisible();
  await expect(codeDialog.getByText("twitter:image")).toBeVisible();
  await page.keyboard.press("Escape");

  // The made-up hostname has no images, so there is nothing to regenerate.
  await row.getByRole("button", { name: "Actions" }).click();
  await expect(
    page.getByRole("menuitem", { name: "Regenerate images" }),
  ).toBeDisabled();
  await page.keyboard.press("Escape");

  await row.getByRole("button", { name: "Actions" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Yes, Delete" })
    .click();
  await expect(row).toHaveCount(0);

  // Signing out returns to the signed-out home page.
  await page.getByRole("button", { name: "Open account menu" }).click();
  await expect(page.getByText(email)).toBeVisible();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(
    page.getByRole("heading", { name: /Instant beautiful OG images/ }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});

test("a wrong code is refused and the right one still works", async ({
  page,
}) => {
  const email = await addUser("wrong-code");
  await signIn(page, email, { wrongCodeFirst: true });
});

test("deleting the account signs out and closes the door", async ({ page }) => {
  const email = await addUser("delete");
  await signIn(page, email);
  await waitForHydration(page, "main button");
  await page.getByRole("button", { name: "Open account menu" }).click();
  await page.getByRole("menuitem", { name: "Delete account" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Yes, Delete" })
    .click();
  await expect(
    page.getByRole("heading", { name: /Instant beautiful OG images/ }),
  ).toBeVisible();
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/sign-in/);
});
