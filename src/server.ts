/**
 * The Worker's entry point. The public `/use` and `/i/*` endpoints answer
 * here, before TanStack Start's request middleware and the router:
 * they don't depend on who is signed in, so crawlers and image requests skip
 * session verification and never load the app's rendering code. REVIEW.md:
 * they never set cookies. Everything else goes to Start.
 */

import { setServingOrigin } from "@/lib/env";
import { withSecurityHeaders } from "@/lib/security-headers";
import { serveImage } from "@/server/image-serving";
import { handleUseRequest } from "@/server/use-endpoint";
import handler, { createServerEntry } from "@tanstack/react-start/server-entry";
import { AsyncLocalStorage } from "node:async_hooks";

const servingOrigins = new AsyncLocalStorage<string>();
setServingOrigin(() => servingOrigins.getStore());

const PUBLIC_ENDPOINT = /^\/(use$|i\/)/;

/**
 * They take no credentials and return no per-user data, so any origin may
 * read them.
 */
const publicCorsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  // The limits are only useful to a browser client that can read them.
  "Access-Control-Expose-Headers":
    "RateLimit-Policy, RateLimit-Remaining, RateLimit-Reset, Retry-After",
};

function withPublicHeaders(response: Response): Response {
  const copy = withSecurityHeaders(response);
  for (const [name, value] of Object.entries(publicCorsHeaders)) {
    copy.headers.set(name, value);
  }
  return copy;
}

async function handlePublicEndpoint(
  request: Request,
  pathname: string,
): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204 });
  }
  if (pathname.startsWith("/i/")) {
    if (request.method === "GET" || request.method === "HEAD") {
      return serveImage(request);
    }
  } else if (request.method === "GET") {
    return handleUseRequest(request);
  } else if (request.method === "HEAD") {
    const response = await handleUseRequest(request);
    await response.body?.cancel();
    return new Response(null, response);
  }
  return new Response("Method not allowed", {
    status: 405,
    headers: { Allow: "GET, HEAD, OPTIONS" },
  });
}

export default createServerEntry({
  fetch(request, opts) {
    const { origin, pathname } = new URL(request.url);
    return servingOrigins.run(origin, async () => {
      if (PUBLIC_ENDPOINT.test(pathname)) {
        return withPublicHeaders(await handlePublicEndpoint(request, pathname));
      }
      return handler.fetch(request, opts);
    });
  },
});
