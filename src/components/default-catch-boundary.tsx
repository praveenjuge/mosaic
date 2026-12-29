import { StatusPage } from "@/components/status-page";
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
      <div className="actions">
        <button
          type="button"
          className="button outline"
          onClick={() => {
            reset();
            router.invalidate();
          }}
        >
          Try Again
        </button>
        <button
          type="button"
          className="button"
          onClick={() => router.navigate({ to: "/" })}
        >
          Go Home
        </button>
      </div>
    </StatusPage>
  );
}
