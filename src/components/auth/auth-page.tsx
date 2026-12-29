import { CodeForm, FormError } from "@/components/auth/code-form";
import Logo from "@/components/logo";
import { LoadingSpinner } from "@/components/spinner";
import { sanitizeRedirectPath } from "@/lib/auth";
import { authErrorMessage, requestSignInCode } from "@/lib/auth-client";
import {
  SIGN_IN_CODE_TTL_MINUTES,
  access_request_url,
  signUpsOpen,
} from "@/lib/constants";
import { useState, useTransition, type FormEvent, type ReactNode } from "react";

function AuthPageShell({ children }: { children: ReactNode }) {
  return (
    <div className="auth-page glow">
      <header>
        <Logo />
      </header>
      <main>
        <div>{children}</div>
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
    <form className="form" onSubmit={handleSubmit}>
      <div className="field">
        <label htmlFor="email">Email</label>
        <input
          className="input"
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
      <button type="submit" className="button" disabled={isPending}>
        {isPending ? <LoadingSpinner /> : "Email me a code"}
      </button>
    </form>
  );
}

function Heading({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="intro">
      <h1>{title}</h1>
      <p className="muted">{children}</p>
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
          <strong>{email}</strong>. It expires in {SIGN_IN_CODE_TTL_MINUTES}{" "}
          minutes.
        </Heading>
        <div className="field">
          <CodeForm
            email={email}
            submitLabel="Sign in"
            onSignedIn={() => {
              // A full load, so every part of the app sees the new session.
              window.location.assign(sanitizeRedirectPath(redirectUrl));
              return new Promise(() => {});
            }}
          />
          <button
            type="button"
            className="button ghost"
            onClick={() => {
              setEmail(undefined);
            }}
          >
            Use a different email
          </button>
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
        <p className="intro muted">
          New here?{" "}
          <a href={access_request_url} className="link">
            Request access
          </a>
        </p>
      )}
    </AuthPageShell>
  );
}
