import { expect, test } from "@playwright/test";
import { waitForHydration } from "./hydration";

test("signed-out pages link to sign-in without loading Clerk", async ({
  page,
}) => {
  // Clerk development instances still redirect the page itself through a
  // handshake, so only count scripts and API calls.
  const clerkRequests: string[] = [];
  page.on("request", (request) => {
    if (
      request.resourceType() !== "document" &&
      /clerk/i.test(new URL(request.url()).hostname)
    ) {
      clerkRequests.push(request.url());
    }
  });

  await page.goto("/");
  await page.waitForLoadState("networkidle");
  expect(clerkRequests).toEqual([]);
  expect(await page.evaluate(() => "Clerk" in window)).toBe(false);

  await page.getByRole("link", { name: "Log In" }).click();
  await expect(page).toHaveURL(/\/sign-in\/?$/);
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
