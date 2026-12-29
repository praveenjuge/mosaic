import { expect, test } from "@playwright/test";
import { waitForHydration } from "./hydration";
import { useOwnAddress } from "./sign-in";

test("signed-out pages link to sign-in without any auth requests", async ({
  page,
}) => {
  const authRequests: string[] = [];
  page.on("request", (request) => {
    if (/\/(?:api\/auth|_serverFn)\//.test(request.url())) {
      authRequests.push(request.url());
    }
  });

  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.getByRole("link", { name: "Log In" }).click();
  await expect(page).toHaveURL(/\/sign-in\/?$/);
  await expect(page.getByLabel("Email")).toBeFocused();
  expect(authRequests).toEqual([]);
});

test("an email without access is told the same as one with it", async ({
  page,
}) => {
  await useOwnAddress(page);
  await page.goto("/sign-in");
  await waitForHydration(page, "form");
  await page.getByLabel("Email").fill(`e2e-${Date.now()}@example.com`);
  await page.getByRole("button", { name: "Email me a code" }).click();
  await expect(page.getByText(/If this email has access/)).toBeVisible();
  const code = page.getByLabel("Sign-in code");
  await expect(code).toBeFocused();
  await expect(code).toHaveAttribute("autocomplete", "one-time-code");
});

test("live demo generates a screenshot", async ({ page }) => {
  await page.goto("/");
  await waitForHydration(page, "form");
  await page.getByLabel("Enter URL for OG image preview").fill("example.com");
  await page.getByRole("button", { name: "Generate preview" }).click();

  const image = page.getByAltText("Mosaic Open Graph Image");
  await expect(image).toHaveAttribute("src", /^data:image\/jpeg;base64,/, {
    timeout: 60_000,
  });
  // The page's CSP must allow the inline screenshot to render.
  await expect
    .poll(() => image.evaluate((el: HTMLImageElement) => el.naturalWidth))
    .toBeGreaterThan(0);
});

test("openapi.json describes the /use endpoint", async ({ request }) => {
  const response = await request.get("/openapi.json");
  expect(response.ok()).toBe(true);
  const spec = await response.json();
  expect(spec.openapi).toMatch(/^3\./);
  const operation = spec.paths["/use"]?.get;
  expect(typeof operation).toBe("object");
  expect(operation.operationId).toBe("getOpenGraphImage");
  expect(Object.keys(operation.responses ?? {})).toEqual(
    expect.arrayContaining(["200", "307", "400", "404", "429", "503", "500"]),
  );
});
