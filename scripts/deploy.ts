/**
 * Publishes the built Worker (`bun run deploy`, after the D1 migrations).
 *
 * A Worker without BETTER_AUTH_SECRET gets a random one, so a copy made with
 * the Deploy to Cloudflare button works without anyone generating it. An
 * existing secret is never replaced: that would sign everyone out. When the
 * secrets can't be listed, this deploys without one and Wrangler checks
 * `secrets.required` itself.
 */

import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const SECRET = "BETTER_AUTH_SECRET";

/** Whether `wrangler secret list` shows for certain that SECRET is missing. */
export function isSecretMissing(exitCode: number, output: string): boolean {
  if (exitCode !== 0) return /Worker ".*" not found/.test(output);
  try {
    const secrets: unknown = JSON.parse(output);
    return (
      Array.isArray(secrets) && !secrets.some(({ name }) => name === SECRET)
    );
  } catch {
    return false;
  }
}

function deploy(...args: string[]): number {
  return Bun.spawnSync(["bunx", "wrangler", "deploy", ...args], {
    stdio: ["inherit", "inherit", "inherit"],
  }).exitCode;
}

function main(): number {
  // Workers Builds deploys to the Worker it is connected to, whatever name
  // the config has. `wrangler deploy` knows that; `secret list` doesn't.
  const name = process.env.WRANGLER_CI_OVERRIDE_NAME;
  const list = Bun.spawnSync(
    ["bunx", "wrangler", "secret", "list", ...(name ? ["--name", name] : [])],
    { stdio: ["ignore", "pipe", "pipe"] },
  );
  const output =
    list.exitCode === 0
      ? list.stdout.toString()
      : `${list.stdout.toString()}${list.stderr.toString()}`;
  if (!isSecretMissing(list.exitCode, output)) return deploy();

  console.log(`Generating ${SECRET} for this Worker.`);
  const directory = mkdtempSync(join(tmpdir(), "mosaic-deploy-"));
  try {
    const file = join(directory, "secrets.json");
    const value = randomBytes(32).toString("base64");
    writeFileSync(file, JSON.stringify({ [SECRET]: value }), { mode: 0o600 });
    return deploy("--secrets-file", file);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

if (import.meta.main) process.exit(main());
