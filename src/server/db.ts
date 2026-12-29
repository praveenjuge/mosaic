/**
 * The query surface shared by `D1Database` and `D1DatabaseSession`, so
 * helpers work with either `env.DB` or a Sessions API session.
 */
export type D1Queryable = Pick<D1Database, "prepare" | "batch">;

/**
 * Saves a website for a user, or returns `false` when they already have it.
 * A session cookie can outlive a deleted account by five minutes, so the
 * account must still exist.
 */
export async function insertSite(
  db: D1Queryable,
  userId: string,
  hostname: string,
): Promise<boolean> {
  // The unique (user_id, url_base) index turns a duplicate into no row.
  const row = await db
    .prepare(
      `INSERT INTO sites (user_id, url_base)
         SELECT id, ? FROM "user" WHERE id = ?
         ON CONFLICT DO NOTHING
         RETURNING id`,
    )
    .bind(hostname, userId)
    .first();
  return row !== null;
}
