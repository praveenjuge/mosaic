import { validateRedirectSearch } from "@/lib/auth";
import { createFileRoute, redirect } from "@tanstack/react-router";

/** Signing in with a code also creates accounts, so there is one page. */
export const Route = createFileRoute("/_auth/sign-up")({
  validateSearch: validateRedirectSearch,
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/sign-in", search, statusCode: 302 });
  },
});
