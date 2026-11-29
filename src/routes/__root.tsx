/// <reference types="vite/client" />

import { getRouteAuth } from "@/lib/clerk-auth";
import { website_description, website_name } from "@/lib/constants";
import { buildOrganizationJsonLd, pageTitle } from "@/lib/seo";
import { themeScript } from "@/lib/theme";
import { getOgImageUrl } from "@/lib/url";
import { cn } from "@/lib/utils";
import geistLatin from "@fontsource-variable/geist/files/geist-latin-wght-normal.woff2?url";
import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRouteWithContext,
} from "@tanstack/react-router";
import { TanStackRouterDevtools } from "@tanstack/react-router-devtools";
import { Suspense, type ReactNode } from "react";
import { DefaultCatchBoundary } from "../components/default-catch-boundary";
import { NotFound } from "../components/not-found";
import appCss from "../styles/app.css?url";

const homeOgImage = getOgImageUrl("");

// The root router context is intentionally empty; child routes augment it via
// `beforeLoad` (see `auth`). `{}` is required here for that augmentation to work.
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export const Route = createRootRouteWithContext<{}>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { title: pageTitle() },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1",
      },
      {
        name: "description",
        content: website_description,
      },
      {
        name: "theme-color",
        content: "#059669",
      },
      {
        name: "application-name",
        content: website_name,
      },
      {
        property: "og:site_name",
        content: website_name,
      },
      {
        property: "og:type",
        content: "website",
      },
      {
        property: "og:image",
        content: homeOgImage,
      },
      {
        name: "twitter:card",
        content: "summary_large_image",
      },
      {
        name: "twitter:image",
        content: homeOgImage,
      },
    ],
    links: [
      // The stylesheet names this font, so without a preload the browser
      // only requests it after downloading and parsing the CSS.
      {
        rel: "preload",
        href: geistLatin,
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous",
      },
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.ico" },
      { rel: "icon", type: "image/svg+xml", href: "/icon.svg" },
      { rel: "apple-touch-icon", href: "/apple-icon.png" },
    ],
  }),
  // `/use` and `/i/*` answer in src/server.ts, and server-handler routes
  // (robots.txt) before the router runs, so this never runs for them.
  beforeLoad: async () => ({ auth: await getRouteAuth() }),
  errorComponent: (props) => (
    <RootDocument>
      <DefaultCatchBoundary {...props} />
    </RootDocument>
  ),
  notFoundComponent: NotFound,
  component: RootComponent,
});

/**
 * Clerk's provider mounts only in the `_app` and `_auth` layouts, so
 * signed-out pages download none of Clerk.
 */
function RootComponent() {
  return (
    <RootDocument>
      <Suspense>
        <Outlet />
      </Suspense>
    </RootDocument>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  const organizationJsonLd = JSON.stringify(buildOrganizationJsonLd());
  const shouldRenderStructuredData = typeof document === "undefined";

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(
        "touch-manipulation font-sans antialiased",
        "font-features-['ss02','ss03','ss04','ss07','ss08','ss09']",
        "[text-rendering:optimizeLegibility]",
      )}
    >
      <head>
        {/* Before the stylesheet, so the first paint has the right theme. */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <HeadContent />
        {shouldRenderStructuredData ? (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: organizationJsonLd }}
          />
        ) : null}
      </head>
      <body className="relative flex min-h-screen flex-col text-sm">
        {children}
        {import.meta.env.DEV ? (
          <TanStackRouterDevtools position="bottom-right" />
        ) : null}
        <Scripts />
      </body>
    </html>
  );
}
