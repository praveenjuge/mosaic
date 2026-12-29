import { Dialog } from "@/components/ui/dialog";
import { useState } from "react";
import { Plus } from "vadivam-react";
import { AddWebsiteForm } from "./add-website-form";

export default function AddWebsite() {
  const [open, setOpen] = useState(false);
  const close = () => {
    setOpen(false);
  };

  return (
    <>
      <button
        type="button"
        className="button sm"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setOpen(true);
        }}
      >
        <Plus />
        Add Website
      </button>
      {open ? (
        <Dialog
          title="Add Website"
          description="Enter the URL of the website you want to add."
          onClose={close}
        >
          <AddWebsiteForm submitLabel="Add" onAdded={close} />
        </Dialog>
      ) : null}
    </>
  );
}
