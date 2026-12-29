import { Skeleton } from "@/components/skeleton";
import { contentLinks } from "@/lib/content";
import { formatNumber } from "@/lib/format";
import {
  ANALYTICS_DAYS,
  matchAnalytics,
  totalRequests,
  type DashboardAnalytics,
  type ReadyAnalytics,
  type TrafficCounts,
} from "@/lib/site-analytics";
import { cleanDisplayUrl } from "@/lib/url";
import { Link } from "@tanstack/react-router";
import { DashboardPanel } from "./dashboard-panel";

/** Stacked bottom to top, in the validated chart order. */
const SERIES: Array<{
  key: keyof TrafficCounts;
  label: string;
  color: string;
}> = [
  {
    key: "cached",
    label: "From cache",
    color: "var(--chart-1)",
  },
  {
    key: "generated",
    label: "New screenshots",
    color: "var(--chart-2)",
  },
  {
    key: "fallback",
    label: "Fallbacks",
    color: "var(--chart-3)",
  },
];

function dayLabel(day: string, style: "short" | "long") {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString(
    "en-US",
    style === "short"
      ? { weekday: "short", timeZone: "UTC" }
      : { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" },
  );
}

function Legend({ totals }: { totals: TrafficCounts }) {
  return (
    <ul className="legend small">
      {SERIES.map(({ key, label, color }) => (
        <li key={key}>
          <Swatch color={color} />
          <span className="muted">{label}</span>
          <span className="medium number">{formatNumber(totals[key])}</span>
        </li>
      ))}
    </ul>
  );
}

type Day = ReadyAnalytics["days"][number];

function Bar({ day, max }: { day: Day; max: number }) {
  const total = totalRequests(day);
  const segments = SERIES.filter(({ key }) => day[key] > 0);

  return (
    <li>
      {/* The whole column is the hover and focus target, not just the bar. */}
      <div
        tabIndex={0}
        aria-label={`${dayLabel(day.day, "long")}: ${formatNumber(total)} requests`}
        className="column"
      >
        {total === 0 ? (
          <span className="bar empty" />
        ) : (
          <span
            className="bar"
            style={{ height: `${Math.max((total / max) * 100, 2)}%` }}
          >
            {segments.map(({ key, color }) => (
              <span
                key={key}
                style={{ flexGrow: day[key], background: color }}
              />
            ))}
          </span>
        )}
      </div>
      <div role="tooltip" className="small">
        <p>{dayLabel(day.day, "long")}</p>
        {SERIES.map(({ key, label, color }) => (
          <p key={key}>
            <Swatch color={color} />
            <span className="muted">{label}</span>
            <span className="number">{formatNumber(day[key])}</span>
          </p>
        ))}
      </div>
    </li>
  );
}

function TrafficChart({ analytics }: { analytics: ReadyAnalytics }) {
  const max = Math.max(1, ...analytics.days.map(totalRequests));

  return (
    <div className="panel-body">
      <Legend totals={analytics.totals} />
      <div className="chart">
        <div aria-hidden="true" className="grid number">
          <span>{formatNumber(max)}</span>
          <span />
          <span />
        </div>
        <ol className="bars">
          {analytics.days.map((day) => (
            <Bar key={day.day} day={day} max={max} />
          ))}
        </ol>
      </div>
      <ol aria-hidden="true" className="days small">
        {analytics.days.map((day) => (
          <li key={day.day}>{dayLabel(day.day, "short")}</li>
        ))}
      </ol>
      {/* A table ignores `sr-only`'s 1px width, so its wrapper takes it. */}
      <div className="sr-only">
        <table>
          <caption>Image requests per day</caption>
          <thead>
            <tr>
              <th scope="col">Day</th>
              {SERIES.map(({ key, label }) => (
                <th key={key} scope="col">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {analytics.days.map((day) => (
              <tr key={day.day}>
                <th scope="row">{dayLabel(day.day, "long")}</th>
                {SERIES.map(({ key }) => (
                  <td key={key}>{day[key]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Unavailable() {
  return <p className="panel-empty">Traffic data is unavailable right now.</p>;
}

function Swatch({ color }: { color: string }) {
  return (
    <span className="swatch" style={{ background: color }} aria-hidden="true" />
  );
}

export function DashboardTraffic({
  analytics,
}: {
  analytics: DashboardAnalytics | null;
}) {
  return (
    <DashboardPanel
      title="Traffic"
      description={`Image requests for your websites, last ${ANALYTICS_DAYS} days`}
    >
      {matchAnalytics(analytics, {
        loading: () => (
          <div className="panel-body">
            <Skeleton height="14rem" />
          </div>
        ),
        unavailable: () => <Unavailable />,
        ready: (ready) => <TrafficChart analytics={ready} />,
      })}
    </DashboardPanel>
  );
}

function TopPagesList({ pages }: { pages: ReadyAnalytics["top_pages"] }) {
  if (pages.length === 0) {
    return (
      <div className="panel-empty">
        <p>No requests yet.</p>
        <p>
          Pages appear here once{" "}
          <Link {...contentLinks.testPreviews} className="link">
            their tags
          </Link>{" "}
          are live.
        </p>
      </div>
    );
  }
  const max = Math.max(1, ...pages.map((page) => page.requests));
  return (
    <ol className="top-pages">
      {pages.map((page) => (
        <li key={page.page_url}>
          <span
            aria-hidden="true"
            className="share"
            style={{ width: `${(page.requests / max) * 100}%` }}
          />
          <a
            href={page.page_url}
            target="_blank"
            rel="noopener noreferrer"
            className="truncate"
          >
            {cleanDisplayUrl(page.page_url)}
          </a>
          <span className="muted number">{formatNumber(page.requests)}</span>
        </li>
      ))}
    </ol>
  );
}

export function DashboardTopPages({
  analytics,
}: {
  analytics: DashboardAnalytics | null;
}) {
  return (
    <DashboardPanel
      title="Top pages"
      description={`Most requested images, last ${ANALYTICS_DAYS} days`}
    >
      {matchAnalytics(analytics, {
        loading: () => (
          <div className="panel-body skeletons">
            {[0, 1, 2, 3].map((index) => (
              <Skeleton key={index} height="1.75rem" />
            ))}
          </div>
        ),
        unavailable: () => <Unavailable />,
        ready: ({ top_pages }) => <TopPagesList pages={top_pages} />,
      })}
    </DashboardPanel>
  );
}
