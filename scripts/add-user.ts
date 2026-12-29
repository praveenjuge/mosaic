/**
 * Adds an account, which lets that email sign in while sign-ups are closed.
 *
 *   bun run user:add someone@example.com            local D1
 *   bun run user:add someone@example.com --remote   production D1
 *   bun run user:add someone@example.com --id user_abc --print
 *
 * `--id` keeps an existing user id, so websites saved under it stay with the
 * account. `--print` only prints the SQL. Adding an email twice does nothing.
 */

import { parseArgs } from "node:util";
import { z } from "zod";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    id: { type: "string" },
    remote: { type: "boolean", default: false },
    print: { type: "boolean", default: false },
  },
});

const email = z.email().parse(positionals[0]?.trim().toLowerCase());
const id = z
  .string()
  .regex(/^[A-Za-z0-9_-]+$/)
  .parse(values.id ?? crypto.randomUUID());

const quote = (value: string) => `'${value.replaceAll("'", "''")}'`;
const now = quote(new Date().toISOString());
const sql = `INSERT INTO "user" ("id", "name", "email", "emailVerified", "createdAt", "updatedAt") VALUES (${quote(id)}, '', ${quote(email)}, 1, ${now}, ${now}) ON CONFLICT DO NOTHING;`;

if (values.print) {
  console.log(sql);
} else {
  const target = values.remote ? "--remote" : "--local";
  const { exitCode } = Bun.spawnSync(
    ["bunx", "wrangler", "d1", "execute", "DB", target, "--command", sql],
    { stdio: ["inherit", "inherit", "inherit"] },
  );
  process.exit(exitCode);
}
