import { CodeForm, FormError } from "@/components/auth/code-form";
import { containerClass } from "@/components/container";
import { inlineLinkClass } from "@/components/inline-link";
import Logo from "@/components/logo";
import { LoadingSpinner } from "@/components/spinner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { sanitizeRedirectPath } from "@/lib/auth";
import { authErrorMessage, requestSignInCode } from "@/lib/auth-client";
import {
  SIGN_IN_CODE_TTL_MINUTES,
  access_request_url,
  signUpsOpen,
} from "@/lib/constants";
import { cn } from "@/lib/utils";
import { Link } from "@tanstack/react-router";
import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { ArrowLeft } from "vadivam-react";

function AuthPageShell({ children }: { children: ReactNode }) {
  return (
    <div className="bg-surface relative isolate flex min-h-screen flex-col">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 mx-auto h-96 max-w-3xl bg-[radial-gradient(closest-side,var(--brand-muted),transparent)]"
      />
      <header
        className={cn(containerClass, "flex h-14 items-center justify-between")}
      >
        <Logo />
        <Link
          to="/"
          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm transition-colors"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Back to site
        </Link>
      </header>
      <main className="mx-auto flex w-full max-w-sm flex-1 items-center justify-center px-4 pt-6 pb-20">
        <div className="bg-background grid w-full gap-6 rounded-2xl border p-6 shadow-xs">
          {children}
        </div>
      </main>
    </div>
  );
}

function EmailForm({ onSent }: { onSent: (email: string) => void }) {
  const [error, setError] = useState<string>();
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const email =
      new FormData(event.currentTarget).get("email")?.toString().trim() ?? "";
    startTransition(async () => {
      const result = await requestSignInCode(email);
      if (result.ok) onSent(email);
      else setError(authErrorMessage(result.code));
    });
  };

  return (
    <form className="grid gap-4" onSubmit={handleSubmit}>
      <div className="grid gap-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          autoFocus
          required
          placeholder="you@example.com"
          readOnly={isPending}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "email-error" : undefined}
        />
        {error ? <FormError id="email-error">{error}</FormError> : null}
      </div>
      <Button type="submit" className="w-full" disabled={isPending}>
        {isPending ? <LoadingSpinner /> : "Email me a code"}
      </Button>
    </form>
  );
}

function Heading({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="grid gap-1.5 text-center">
      <h1 className="text-lg font-semibold tracking-tight">{title}</h1>
      <p className="text-muted-foreground text-sm text-balance">{children}</p>
    </div>
  );
}

export function AuthPage({ redirectUrl }: { redirectUrl?: string }) {
  const [email, setEmail] = useState<string>();

  if (email) {
    return (
      <AuthPageShell>
        <Heading title="Check your email">
          {/* Says the same with or without an account. */}
          {signUpsOpen
            ? "We sent a code to "
            : "If this email has access, a code is on its way to "}
          <span className="text-foreground font-medium wrap-anywhere">
            {email}
          </span>
          . It expires in {SIGN_IN_CODE_TTL_MINUTES} minutes.
        </Heading>
        <div className="grid gap-2">
          <CodeForm
            email={email}
            submitLabel="Sign in"
            onSignedIn={() => {
              // A full load, so every part of the app sees the new session.
              window.location.assign(sanitizeRedirectPath(redirectUrl));
              return new Promise(() => {});
            }}
          />
          <Button
            variant="ghost"
            className="w-full"
            onClick={() => {
              setEmail(undefined);
            }}
          >
            Use a different email
          </Button>
        </div>
      </AuthPageShell>
    );
  }

  return (
    <AuthPageShell>
      <Heading title="Sign in to Mosaic">
        We&apos;ll email you a code. No password needed.
      </Heading>
      <EmailForm onSent={setEmail} />
      {signUpsOpen ? null : (
        <p className="text-muted-foreground text-center text-sm">
          New here?{" "}
          <a href={access_request_url} className={inlineLinkClass}>
            Request access
          </a>
        </p>
      )}
    </AuthPageShell>
  );
}
