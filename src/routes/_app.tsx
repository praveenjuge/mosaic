import UserProfile from "@/components/header/user-profile";
import { SiteLayout } from "@/components/site-layout";
import { Outlet, createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_app")({
  beforeLoad: ({ context, location }) => {
    if (!context.auth.userId) {
      throw redirect({
        to: "/sign-in",
        search: { redirect_url: location.href },
        statusCode: 302,
      });
    }
  },
  component: AppLayout,
});

function AppLayout() {
  const { auth } = Route.useRouteContext();
  return (
    <SiteLayout
      account={auth.email ? <UserProfile email={auth.email} /> : null}
    >
      <Outlet />
    </SiteLayout>
  );
}
