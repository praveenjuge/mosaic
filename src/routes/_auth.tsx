import { authenticatedHomePath } from "@/lib/auth";
import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_auth")({
  beforeLoad: ({ context }) => {
    if (context.auth.userId) {
      throw redirect({ to: authenticatedHomePath, statusCode: 302 });
    }
  },
});
