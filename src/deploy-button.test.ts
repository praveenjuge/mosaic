/**
 * What the README's Deploy to Cloudflare button needs from this repository:
 * someone else's account has none of our secrets, build variables, or domains.
 * https://developers.cloudflare.com/workers/platform/deploy-buttons/
 */

import { describe, expect, test } from "bun:test";
import { isSecretMissing } from "../scripts/deploy";

const read = (name: string) =>
  Bun.file(new URL(`../${name}`, import.meta.url)).text();

type Named = { name?: string; binding?: string };
type Config = {
  d1_databases: Named[];
  r2_buckets: Named[];
  browser: Named;
  analytics_engine_datasets: Named[];
  analytics: Named;
  ratelimits: Named[];
  send_email: (Named & { allowed_sender_addresses?: string[] })[];
  vars: Record<string, string>;
};
const config = Bun.JSONC.parse(await read("wrangler.jsonc")) as Config;
const manifest = JSON.parse(await read("package.json"));
/** The button asks for each uncommented line and makes it a runtime secret. */
const prompts = [...(await read(".env.example")).matchAll(/^(\w+)=/gm)].map(
  ([, name]) => name,
);

describe("Deploy to Cloudflare button", () => {
  test("asks for no build variables, which it can't set", () => {
    expect(prompts.filter((name) => name.startsWith("VITE_"))).toEqual([]);
  });

  test("asks only for what a new owner has to enter", () => {
    expect(prompts).toEqual(["OWNER_EMAIL"]);
  });

  test("lets a copy send codes from its own domain", () => {
    for (const binding of config.send_email) {
      expect(binding.allowed_sender_addresses).toBeUndefined();
    }
  });

  test("explains every binding, variable, and prompt on the setup page", () => {
    const bindings = [
      ...config.d1_databases,
      ...config.r2_buckets,
      config.browser,
      ...config.analytics_engine_datasets,
      config.analytics,
      ...config.ratelimits,
      ...config.send_email,
    ].map(({ binding, name }) => binding ?? name ?? "");
    expect(Object.keys(manifest.cloudflare.bindings).sort()).toEqual(
      [...bindings, ...Object.keys(config.vars), ...prompts].sort(),
    );
  });
});

describe("the deploy script's session secret", () => {
  test("is generated for a new Worker and for one without it", () => {
    expect(isSecretMissing(1, '✘ [ERROR] Worker "mosaic" not found.')).toBe(
      true,
    );
    expect(isSecretMissing(0, '[{"name":"OWNER_EMAIL"}]')).toBe(true);
    expect(isSecretMissing(0, "[]")).toBe(true);
  });

  test("is never replaced when it exists or can't be checked", () => {
    expect(isSecretMissing(0, '[{"name":"BETTER_AUTH_SECRET"}]')).toBe(false);
    expect(isSecretMissing(1, "Authentication error [code: 10000]")).toBe(
      false,
    );
    expect(isSecretMissing(0, "unexpected")).toBe(false);
  });
});
