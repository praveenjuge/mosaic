import { access_request_url, signUpsOpen } from "@/lib/constants";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

export function SignInLink({
  className,
  children,
}: {
  className: string;
  children: ReactNode;
}) {
  return (
    <Link
      to="/sign-in"
      search={{ redirect_url: undefined }}
      className={className}
    >
      {children}
    </Link>
  );
}

/**
 * The call to action for new users: `children` leads to sign-in, which also
 * creates accounts, or "Request access" opens an email while sign-ups are
 * closed.
 */
export function SignUpLink({
  className,
  children,
  icon,
}: {
  className: string;
  children: ReactNode;
  icon?: ReactNode;
}) {
  if (signUpsOpen) {
    return (
      <SignInLink className={className}>
        {children}
        {icon}
      </SignInLink>
    );
  }
  return (
    <a href={access_request_url} className={className}>
      Request access
      {icon}
    </a>
  );
}
