import ClerkShell from "@/components/auth/clerk-shell";
import Footer from "@/components/footer";
import Header from "@/components/header/header";
import HeaderSignedIn from "@/components/header/header-signed-in";
import { signInPath } from "@/lib/clerk-auth";
import { Outlet, createFileRoute, redirect } from "@tanstack/react-router";

/**
 * Signed-in pages. Clerk's provider mounts here and on the sign-in and
 * sign-up pages only; this layout's chunk carries Clerk's React code.
 */
export const Route = createFileRoute("/_app")({
  beforeLoad: ({ context, location }) => {
    if (!context.auth.userId) {
      throw redirect({
        href: `${signInPath}?redirect_url=${encodeURIComponent(location.href)}`,
        statusCode: 302,
      });
    }
  },
  component: AppLayout,
});

function AppLayout() {
  return (
    <ClerkShell authPage={false}>
      <Header account={<HeaderSignedIn />} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-12 pb-20 md:px-6 md:pt-16">
        <Outlet />
      </main>
      <Footer />
    </ClerkShell>
  );
}
