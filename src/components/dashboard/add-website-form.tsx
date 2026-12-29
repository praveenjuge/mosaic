import { LoadingSpinner } from "@/components/spinner";
import { useTransition, type FormEvent } from "react";
import { useWebsiteActions } from "./use-website-actions";

export function AddWebsiteForm({
  submitLabel,
  onAdded,
}: {
  submitLabel: string;
  onAdded?: () => void;
}) {
  const [isSubmitting, startSubmitting] = useTransition();
  const { addWebsite } = useWebsiteActions();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const url = new FormData(event.currentTarget).get("website")?.toString();
    startSubmitting(async () => {
      if (await addWebsite(url ?? "")) onAdded?.();
    });
  };

  return (
    <form className="form" onSubmit={handleSubmit}>
      <div className="field">
        <label htmlFor="website">Website</label>
        <input
          className="input"
          id="website"
          name="website"
          type="text"
          placeholder="example.com or https://example.com"
          required
          disabled={isSubmitting}
        />
      </div>
      <button type="submit" className="button" disabled={isSubmitting}>
        {isSubmitting ? <LoadingSpinner /> : submitLabel}
      </button>
    </form>
  );
}
