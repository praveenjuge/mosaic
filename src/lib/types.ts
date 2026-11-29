export type DashboardImageSummary = {
  key: string;
  page_url: string;
  size_in_bytes: number;
  generated_at: number;
  url_base: string;
};

export type DashboardWebsite = {
  id: number;
  url_base: string;
  image_count: number;
  last_generated_at: number | null;
};

export type DashboardStats = {
  /** Newest first. */
  websites: DashboardWebsite[];
  latest_screenshots: DashboardImageSummary[];
  budget: DashboardBudget;
};

/** New screenshots used today against a daily limit. */
export type BudgetUsage = { used: number; limit: number };

export type DashboardBudget = {
  /** Every `/use` screenshot across the service. */
  service: BudgetUsage;
  /** Screenshots the user started: adding sites and regenerating pages. */
  user: BudgetUsage;
  /** When both reset (the next UTC midnight), in milliseconds. */
  resets_at: number;
};

/** The page details and screenshot `/use?mode=demo` answers with. */
export type DemoPreview = {
  normalizedUrl: string;
  title: string;
  description: string;
  /** The page's own `og:image`, or "". */
  image: string;
  /** `null` only when the screenshot failed, with `error` saying why. */
  imageUrl: string | null;
  error?: string;
  /** Set when the live screenshot was skipped and an example is shown. */
  notice?: string;
};

/** What `/use?mode=demo` answers: a preview, or why there is none. */
export type DemoResponse = DemoPreview | { error: string };
