import { contentLinks } from "@/lib/content";
import { formatNumber } from "@/lib/format";
import type { BudgetUsage, DashboardBudget } from "@/lib/types";
import { Link } from "@tanstack/react-router";
import { DashboardPanel } from "./dashboard-panel";

function Meter({
  label,
  description,
  usage,
}: {
  label: string;
  description: string;
  usage: BudgetUsage;
}) {
  const left = Math.max(0, usage.limit - usage.used);
  const ratio = Math.min(1, usage.used / usage.limit);

  return (
    <div className="meter">
      <div>
        <p className="medium">{label}</p>
        <p className="number">
          {formatNumber(usage.used)}
          <span className="muted"> / {formatNumber(usage.limit)}</span>
        </p>
      </div>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={usage.limit}
        aria-valuenow={usage.used}
      >
        <div
          style={{
            width: `${ratio * 100}%`,
            background: ratio >= 0.9 ? "var(--chart-3)" : "var(--chart-1)",
          }}
        />
      </div>
      <p className="muted small">
        {left === 0
          ? "Limit reached. Cached images keep serving."
          : `${formatNumber(left)} left. ${description}`}
      </p>
    </div>
  );
}

export function DashboardUsage({ budget }: { budget: DashboardBudget }) {
  return (
    <DashboardPanel
      title="Today's usage"
      description="New screenshots since midnight UTC"
    >
      <div className="usage">
        <Meter
          label="Your screenshots"
          description="Adding websites and regenerating pages count here."
          usage={budget.user}
        />
        <Meter
          label="Service capacity"
          description="Shared by every /use request on Mosaic."
          usage={budget.service}
        />
        <p className="muted small">
          Cached images never count.{" "}
          <Link {...contentLinks.usageLimits} className="link">
            How limits work
          </Link>
        </p>
      </div>
    </DashboardPanel>
  );
}
