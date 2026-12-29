function ensureTrailingSlash(url: string) {
  return url.endsWith("/") ? url : `${url}/`;
}

let servingOrigin = (): string | undefined =>
  typeof window === "undefined" ? undefined : window.location.origin;

/** The Worker entry tells this module which origin a request came in on. */
export function setServingOrigin(origin: () => string | undefined) {
  servingOrigin = origin;
}

export const publicEnv = {
  /**
   * `VITE_SITE_URL` when the build set it, otherwise the origin serving the
   * request. A copy made with the Deploy to Cloudflare button can't know its
   * URL before its first deploy. Without the variable this only works while
   * handling a request, so never read it when a module loads.
   */
  get siteUrl(): string {
    const url = import.meta.env.VITE_SITE_URL || servingOrigin();
    if (!url) {
      throw new Error("The site URL is only known while handling a request.");
    }
    return ensureTrailingSlash(url);
  },
};
