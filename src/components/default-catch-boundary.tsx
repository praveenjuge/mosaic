import { StatusPage } from "@/components/status-page";
import { Button } from "@/components/ui/button";
import type { ErrorComponentProps } from "@tanstack/react-router";
import { useRouter } from "@tanstack/react-router";

export function DefaultCatchBoundary({ error, reset }: ErrorComponentProps) {
  const router = useRouter();

  return (
    <StatusPage
      status="Error"
      tone="destructive"
      title="Something went wrong"
      description={error instanceof Error ? error.message : "Unexpected error"}
    >
      <div className="mt-8 flex gap-2">
        <Button
          variant="outline"
          onClick={() => {
            reset();
            router.invalidate();
          }}
        >
          Try Again
        </Button>
        <Button onClick={() => router.navigate({ to: "/" })}>Go Home</Button>
      </div>
    </StatusPage>
  );
}
