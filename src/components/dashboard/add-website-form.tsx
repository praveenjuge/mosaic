import { LoadingSpinner } from "@/components/spinner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
    <form className="grid gap-4" onSubmit={handleSubmit}>
      <div className="grid gap-2">
        <Label htmlFor="website">Website</Label>
        <Input
          id="website"
          name="website"
          type="text"
          placeholder="example.com or https://example.com"
          required
          disabled={isSubmitting}
        />
      </div>
      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? <LoadingSpinner /> : submitLabel}
      </Button>
    </form>
  );
}
