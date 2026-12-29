import { LoadingSpinner } from "@/components/spinner";
import { Dialog } from "@/components/ui/dialog";
import { Menu, MenuItem } from "@/components/ui/menu";
import { useState, useTransition } from "react";
import { Ellipsis, RefreshCcw, Trash } from "vadivam-react";
import { useWebsiteActions } from "./use-website-actions";

function ConfirmDialog({
  title,
  description,
  confirmLabel,
  isPending,
  onConfirm,
  onClose,
}: {
  title: string;
  description: string;
  confirmLabel: string;
  isPending: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog alert title={title} description={description} onClose={onClose}>
      <footer>
        <button
          type="button"
          className="button outline"
          onClick={onClose}
          disabled={isPending}
        >
          Cancel
        </button>
        <button
          type="button"
          className="button destructive"
          onClick={onConfirm}
          disabled={isPending}
        >
          {isPending ? <LoadingSpinner /> : confirmLabel}
        </button>
      </footer>
    </Dialog>
  );
}

interface WebsiteActionsProps {
  websiteId: number;
  currentUrl: string;
  imageCount: number;
}

export function WebsiteActions({
  websiteId,
  currentUrl,
  imageCount,
}: WebsiteActionsProps) {
  const [regenerateOpen, setRegenerateOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [isRegenerating, startRegenerating] = useTransition();
  const [isDeleting, startDeleting] = useTransition();
  const { regenerateWebsite, removeWebsite } = useWebsiteActions();

  const handleRegenerateAction = () => {
    startRegenerating(async () => {
      if (await regenerateWebsite(websiteId)) setRegenerateOpen(false);
    });
  };

  const handleDeleteAction = () => {
    startDeleting(async () => {
      if (await removeWebsite(websiteId)) setDeleteOpen(false);
    });
  };

  return (
    <>
      <Menu
        label="Actions"
        trigger={<Ellipsis />}
        triggerClass="button ghost icon-only"
      >
        <MenuItem
          disabled={imageCount === 0}
          onClick={() => {
            setRegenerateOpen(true);
          }}
        >
          <RefreshCcw />
          Regenerate images
        </MenuItem>
        <MenuItem
          className="destructive"
          onClick={() => {
            setDeleteOpen(true);
          }}
        >
          <Trash />
          Delete
        </MenuItem>
      </Menu>

      {regenerateOpen ? (
        <ConfirmDialog
          title={`Regenerate images for ${currentUrl}?`}
          description={`This marks all ${imageCount} ${
            imageCount === 1 ? "image" : "images"
          } for this website out of date. Each page gets a new screenshot the next time it is requested, and its current image keeps serving until then. To refresh a single page right away, use Regenerate on its image. Images are shared, so this also refreshes them for any other Mosaic user who saved this hostname.`}
          confirmLabel="Yes, Regenerate"
          isPending={isRegenerating}
          onConfirm={handleRegenerateAction}
          onClose={() => {
            setRegenerateOpen(false);
          }}
        />
      ) : null}

      {deleteOpen ? (
        <ConfirmDialog
          title={`Delete Website ${currentUrl}?`}
          description="This removes the website from your account. Shared cached images are unaffected and continue refreshing automatically while any Mosaic user has this hostname saved."
          confirmLabel="Yes, Delete"
          isPending={isDeleting}
          onConfirm={handleDeleteAction}
          onClose={() => {
            setDeleteOpen(false);
          }}
        />
      ) : null}
    </>
  );
}
