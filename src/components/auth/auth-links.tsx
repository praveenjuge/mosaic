import { Button } from "@/components/ui/button";
import { access_request_url, signUpsOpen } from "@/lib/constants";
import { Link } from "@tanstack/react-router";
import type { ComponentProps, ReactNode } from "react";

type AuthLinkProps = Pick<
  ComponentProps<typeof Button>,
  "variant" | "size" | "className"
>;

export function SignInLink({
  children,
  ...props
}: AuthLinkProps & { children: ReactNode }) {
  return (
    <Button asChild {...props}>
      <Link to="/sign-in" search={{ redirect_url: undefined }}>
        {children}
      </Link>
    </Button>
  );
}

/**
 * The call to action for new users: `children` leads to sign-in, which also
 * creates accounts, or "Request access" opens an email while sign-ups are
 * closed.
 */
export function SignUpLink({
  children,
  icon,
  ...props
}: AuthLinkProps & { children: ReactNode; icon?: ReactNode }) {
  if (signUpsOpen) {
    return (
      <SignInLink {...props}>
        {children}
        {icon}
      </SignInLink>
    );
  }
  return (
    <Button asChild {...props}>
      <a href={access_request_url}>
        Request access
        {icon}
      </a>
    </Button>
  );
}
