/**
 * The query surface shared by `D1Database` and `D1DatabaseSession`, so
 * helpers work with either `env.DB` or a Sessions API session.
 */
export type D1Queryable = Pick<D1Database, "prepare" | "batch">;
