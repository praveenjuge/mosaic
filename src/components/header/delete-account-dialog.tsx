import { CodeForm } from "@/components/auth/code-form";
import { LoadingSpinner } from "@/components/spinner";
import { Dialog } from "@/components/ui/dialog";
import {
  authErrorMessage,
  deleteAccount,
  requestSignInCode,
} from "@/lib/auth-client";
import { toast } from "@/lib/toast";
import { useState, useTransition } from "react";

/**
 * Deletes the account and its saved websites. A sign-in older than a day
 * can't delete the account, so the dialog then asks for a new code first.
 */
export function DeleteAccountDialog({
  email,
  open,
  onClose,
}: {
  email: string;
  open: boolean;
  onClose: () => void;
}) {
  const [needsCode, setNeedsCode] = useState(false);
  const [isPending, startTransition] = useTransition();

  /** Returns the error code when the account wasn't deleted. */
  const tryDelete = async (): Promise<string | undefined> => {
    const result = await deleteAccount();
    if (!result.ok) return result.code;
    window.location.assign("/");
    return new Promise(() => {});
  };

  const handleDelete = () => {
    startTransition(async () => {
      let code = await tryDelete();
      if (code === "SESSION_EXPIRED") {
        const sent = await requestSignInCode(email);
        if (sent.ok) {
          setNeedsCode(true);
          return;
        }
        code = sent.code;
      }
      toast({ kind: "error", message: authErrorMessage(code ?? "") });
    });
  };

  if (!open) return null;
  const close = () => {
    onClose();
    setNeedsCode(false);
  };

  return (
    <Dialog
      alert
      title="Delete your account?"
      description={
        needsCode
          ? `To confirm it's you, enter the code we sent to ${email}. Your account is deleted right after.`
          : "This deletes your account and removes your saved websites. It can't be undone. Images already generated are shared and keep working."
      }
      onClose={close}
    >
      {needsCode ? (
        <CodeForm
          email={email}
          submitLabel="Delete account"
          onSignedIn={async () => {
            const code = await tryDelete();
            toast({ kind: "error", message: authErrorMessage(code ?? "") });
          }}
        />
      ) : null}
      <footer>
        <button
          type="button"
          className="button outline"
          onClick={close}
          disabled={isPending}
        >
          Cancel
        </button>
        {needsCode ? null : (
          <button
            type="button"
            className="button destructive"
            onClick={handleDelete}
            disabled={isPending}
          >
            {isPending ? <LoadingSpinner /> : "Yes, Delete"}
          </button>
        )}
      </footer>
    </Dialog>
  );
}
