import { LoadingSpinner } from "@/components/spinner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  authErrorMessage,
  requestSignInCode,
  signInWithCode,
} from "@/lib/auth-client";
import { SIGN_IN_CODE_LENGTH } from "@/lib/constants";
import { useEffect, useId, useState, useTransition } from "react";

const RESEND_SECONDS = 30;

export function FormError({ id, children }: { id: string; children: string }) {
  return (
    <p id={id} role="alert" className="text-destructive text-sm">
      {children}
    </p>
  );
}

/**
 * Asks for the code emailed to `email` and signs in with it, submitting as
 * soon as every digit is in. Mount it once a code has been requested.
 */
export function CodeForm({
  email,
  submitLabel,
  onSignedIn,
}: {
  email: string;
  submitLabel: string;
  /** The form stays busy until this settles. */
  onSignedIn: () => void | Promise<void>;
}) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  const [resendIn, setResendIn] = useState(RESEND_SECONDS);
  const [isPending, startTransition] = useTransition();
  const inputId = useId();
  const errorId = useId();

  useEffect(() => {
    if (resendIn === 0) return;
    const timer = setTimeout(() => {
      setResendIn(resendIn - 1);
    }, 1000);
    return () => {
      clearTimeout(timer);
    };
  }, [resendIn]);

  const submit = (value: string) => {
    if (isPending) return;
    startTransition(async () => {
      const result = await signInWithCode(email, value);
      if (result.ok) {
        await onSignedIn();
        return;
      }
      setError(authErrorMessage(result.code));
      setCode("");
    });
  };

  const resend = () => {
    startTransition(async () => {
      const result = await requestSignInCode(email);
      setCode("");
      setError(result.ok ? undefined : authErrorMessage(result.code));
      if (result.ok) setResendIn(RESEND_SECONDS);
    });
  };

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        submit(code);
      }}
    >
      <div className="grid gap-2">
        <Label htmlFor={inputId}>Sign-in code</Label>
        <Input
          id={inputId}
          name="code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          required
          pattern={`[0-9]{${SIGN_IN_CODE_LENGTH}}`}
          title={`The ${SIGN_IN_CODE_LENGTH} digits from the email`}
          className="tabular-nums"
          value={code}
          readOnly={isPending}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          onChange={(event) => {
            // Pasted codes may carry spaces or a dash.
            const digits = event.target.value
              .replaceAll(/\D/g, "")
              .slice(0, SIGN_IN_CODE_LENGTH);
            setCode(digits);
            if (digits.length === SIGN_IN_CODE_LENGTH) submit(digits);
          }}
        />
        {error ? <FormError id={errorId}>{error}</FormError> : null}
      </div>
      <Button type="submit" className="w-full" disabled={isPending}>
        {isPending ? <LoadingSpinner /> : submitLabel}
      </Button>
      <Button
        type="button"
        variant="ghost"
        className="w-full"
        disabled={isPending || resendIn > 0}
        onClick={resend}
      >
        {resendIn > 0 ? `Resend code in ${resendIn}s` : "Resend code"}
      </Button>
    </form>
  );
}
