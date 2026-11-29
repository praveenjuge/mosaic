import { SignInLink, SignUpLink } from "@/components/auth/auth-links";
import { containerClass } from "@/components/container";
import { landingSections } from "@/components/home/sections";
import { authenticatedHomePath } from "@/lib/clerk-auth";
import { cn } from "@/lib/utils";
import { Link, useRouteContext } from "@tanstack/react-router";
import type { ReactNode } from "react";
import Logo from "../logo";

const navLinkClass =
  "text-muted-foreground hover:text-foreground data-[status=active]:text-foreground rounded-md px-2.5 py-1.5 text-sm transition-colors";

function HeaderNav({ signedIn }: { signedIn: boolean }) {
  return (
    <nav aria-label="Main" className="flex items-center gap-0.5">
      {signedIn ? (
        <Link to={authenticatedHomePath} className={navLinkClass}>
          Dashboard
        </Link>
      ) : (
        <Link
          to="/"
          hash={landingSections.features}
          activeOptions={{ includeHash: true }}
          className={cn(navLinkClass, "hidden sm:inline-flex")}
        >
          Features
        </Link>
      )}
      <Link to="/help" className={navLinkClass}>
        Help
      </Link>
    </nav>
  );
}

/**
 * `account` is the signed-in pages' account menu, which needs Clerk. Public
 * pages don't load Clerk, so signed-in visitors there reach their account
 * through the Dashboard link.
 */
const Header = ({ account }: { account?: ReactNode }) => {
  const { auth } = useRouteContext({ from: "__root__" });
  const signedIn = auth.userId !== null;

  return (
    <header className="bg-background/80 supports-backdrop-filter:bg-background/70 sticky top-0 z-50 w-full border-b backdrop-blur-lg">
      <div
        className={cn(
          containerClass,
          "flex h-14 items-center justify-between gap-4",
        )}
      >
        <div className="flex items-center gap-4 md:gap-6">
          <Logo />
          <HeaderNav signedIn={signedIn} />
        </div>
        {signedIn ? (
          account
        ) : (
          <div className="flex items-center gap-1.5">
            <SignInLink variant="ghost">Log In</SignInLink>
            <SignUpLink>Get started</SignUpLink>
          </div>
        )}
      </div>
    </header>
  );
};

export default Header;
