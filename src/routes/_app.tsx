import ClerkShell from "@/components/auth/clerk-shell";
import UserProfile from "@/components/header/user-profile";
import { SiteLayout } from "@/components/site-layout";
import { Outlet, createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_app")({
  beforeLoad: ({ context, location }) => {
    if (!context.auth.userId) {
      throw redirect({
        to: "/sign-in/$",
        params: { _splat: "" },
        search: { redirect_url: location.href },
        statusCode: 302,
      });
    }
  },
  component: AppLayout,
});

function AppLayout() {
  return (
    <ClerkShell authPage={false}>
      <SiteLayout account={<UserProfile />}>
        <Outlet />
      </SiteLayout>
    </ClerkShell>
  );
}
