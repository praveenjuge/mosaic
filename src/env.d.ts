/** Optional secrets, which `wrangler types` can't generate. */
declare namespace Cloudflare {
  interface Env {
    /** Always gets an account, even while sign-ups are closed. */
    OWNER_EMAIL?: string;
  }
}
