import { LoaderCircle } from "vadivam-react";

export function LoadingSpinner() {
  return (
    <>
      <LoaderCircle className="animate-spin" aria-hidden="true" />
      <span className="sr-only">Loading...</span>
    </>
  );
}
