import { DeleteAccountDialog } from "@/components/header/delete-account-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { authErrorMessage, signOut } from "@/lib/auth-client";
import { toast } from "@/lib/toast";
import { useId, useState } from "react";
import { LogOut, Trash } from "vadivam-react";

async function handleSignOut() {
  const result = await signOut();
  // A full load, so nothing from the signed-in app stays in memory.
  if (result.ok) window.location.assign("/");
  else toast({ kind: "error", message: authErrorMessage(result.code) });
}

/** The header's account menu. */
export default function UserProfile({ email }: { email: string }) {
  const [deleteOpen, setDeleteOpen] = useState(false);
  const emailId = useId();

  return (
    <div className="flex items-center">
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label="Open account menu"
          className="focus-visible:ring-ring/50 bg-brand-muted text-foreground flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-medium uppercase outline-none focus-visible:ring-3"
        >
          {email.charAt(0)}
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          aria-labelledby={emailId}
          className="w-64 max-w-[calc(100vw-2rem)]"
        >
          <div className="px-1.5 py-2 text-sm">
            <p className="text-muted-foreground text-xs">Signed in as</p>
            <p id={emailId} className="truncate font-medium">
              {email}
            </p>
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => void handleSignOut()}>
            <LogOut />
            Sign out
          </DropdownMenuItem>
          <DropdownMenuItem
            variant="destructive"
            onClick={() => {
              setDeleteOpen(true);
            }}
          >
            <Trash />
            Delete account
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <DeleteAccountDialog
        email={email}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
      />
    </div>
  );
}
