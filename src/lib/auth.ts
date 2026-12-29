export const authenticatedHomePath = "/dashboard";
export const signInPath = "/sign-in";
export const signUpPath = "/sign-up";
export const authApiPath = "/api/auth";

/** Route auth as `beforeLoad` sees it. */
export type RouteAuth = { userId: string | null; email: string | null };

/** Whether the request carries Better Auth's session cookie, valid or not. */
export function hasSessionCookie(cookieHeader: string | null): boolean {
  return (cookieHeader ?? "").split(";").some((part) => {
    const name = part.split("=", 1)[0].trim();
    // HTTPS adds a `__Secure-` prefix.
    return /^(?:__Secure-)?better-auth\.session_token$/.test(name);
  });
}

/**
 * Whether this page was rendered signed out. The session cookie is hidden
 * from scripts, so the browser remembers the server's answer instead of
 * asking again on every navigation. Signing in or out reloads the page.
 */
let knownSignedOut = false;

/** Called by the root component with the server's answer. */
export function rememberRouteAuth({ userId }: RouteAuth): void {
  knownSignedOut = userId === null;
}

export async function getRouteAuth(): Promise<RouteAuth> {
  if (typeof window !== "undefined" && knownSignedOut) {
    return { userId: null, email: null };
  }
  // Imported only when needed, so the browser loads the server function
  // runtime (about 12 KB) only when it calls one.
  const { fetchRouteAuth } = await import("@/server/route-auth");
  return fetchRouteAuth();
}

export function sanitizeRedirectPath(redirectUrl?: string) {
  if (
    !redirectUrl ||
    !redirectUrl.startsWith("/") ||
    redirectUrl.startsWith("//")
  ) {
    return authenticatedHomePath;
  }

  try {
    const parsed = new URL(redirectUrl, "https://mosaic.local");
    // "/.//host" normalizes to "//host", which browsers read as another site.
    if (parsed.pathname.startsWith("//")) return authenticatedHomePath;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return authenticatedHomePath;
  }
}

export function validateRedirectSearch(search: Record<string, unknown>) {
  return {
    redirect_url:
      typeof search.redirect_url === "string" ? search.redirect_url : undefined,
  };
}
