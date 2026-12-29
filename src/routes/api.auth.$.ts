import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/auth/$")({
  server: {
    handlers: {
      // Every method, so the rest don't fall through to an HTML page.
      ANY: async ({ request }) => {
        const { handleAuthRequest } = await import("@/server/auth");
        return handleAuthRequest(request);
      },
    },
  },
});
