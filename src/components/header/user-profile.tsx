import { DeleteAccountDialog } from "@/components/header/delete-account-dialog";
import { Menu, MenuItem } from "@/components/ui/menu";
import { authErrorMessage, signOut } from "@/lib/auth-client";
import { toast } from "@/lib/toast";
import { useState } from "react";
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

  return (
    <div>
      <Menu
        label="Open account menu"
        trigger={email.charAt(0)}
        triggerClass="avatar"
        align="end"
        className="account-menu"
      >
        <div>
          <p className="muted small">Signed in as</p>
          <p className="truncate medium">{email}</p>
        </div>
        <hr />
        <MenuItem onClick={() => void handleSignOut()}>
          <LogOut />
          Sign out
        </MenuItem>
        <MenuItem
          className="destructive"
          onClick={() => {
            setDeleteOpen(true);
          }}
        >
          <Trash />
          Delete account
        </MenuItem>
      </Menu>
      <DeleteAccountDialog
        email={email}
        open={deleteOpen}
        onClose={() => {
          setDeleteOpen(false);
        }}
      />
    </div>
  );
}
