import { SignInLink, SignUpLink } from "@/components/auth/auth-links";
import { landingSections } from "@/components/home/sections";
import { authenticatedHomePath } from "@/lib/auth";
import { Link, useRouteContext } from "@tanstack/react-router";
import type { ReactNode } from "react";
import Logo from "../logo";

function HeaderNav({ signedIn }: { signedIn: boolean }) {
  return (
    <nav aria-label="Main">
      {signedIn ? (
        <Link to={authenticatedHomePath}>Dashboard</Link>
      ) : (
        <Link
          to="/"
          hash={landingSections.features}
          activeOptions={{ includeHash: true }}
          className="wide-only"
        >
          Features
        </Link>
      )}
      <Link to="/help">Help</Link>
    </nav>
  );
}

/**
 * `account` is the dashboard's account menu. Public pages leave out its
 * code, so signed-in visitors there reach it through the Dashboard link.
 */
const Header = ({ account }: { account?: ReactNode }) => {
  const { auth } = useRouteContext({ from: "__root__" });
  const signedIn = auth.userId !== null;

  return (
    <header className="site-header">
      <div className="container">
        <div className="brand">
          <Logo />
          <HeaderNav signedIn={signedIn} />
        </div>
        {signedIn ? (
          account
        ) : (
          <div className="actions">
            <SignInLink className="button ghost">Log In</SignInLink>
            <SignUpLink className="button">Get started</SignUpLink>
          </div>
        )}
      </div>
    </header>
  );
};

export default Header;
