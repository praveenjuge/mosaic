import { AuthPage } from "@/components/auth/auth-page";
import { validateRedirectSearch } from "@/lib/clerk-auth";
import { buildPrivateHead } from "@/lib/seo";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_auth/sign-in/$")({
  validateSearch: validateRedirectSearch,
  head: () => buildPrivateHead("Sign In"),
  component: SignInPage,
});

function SignInPage() {
  const { redirect_url } = Route.useSearch();
  return <AuthPage form="sign-in" redirectUrl={redirect_url} />;
}
