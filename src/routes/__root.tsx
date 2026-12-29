/// <reference types="vite/client" />

import { getRouteAuth, rememberRouteAuth } from "@/lib/auth";
import { website_name } from "@/lib/constants";
import { describePage, organizationJsonLdScript } from "@/lib/seo";
import { themeScript } from "@/lib/theme";
import { cn } from "@/lib/utils";
import geistLatin from "@fontsource-variable/geist/files/geist-latin-wght-normal.woff2?url";
import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRoute,
} from "@tanstack/react-router";
import { TanStackRouterDevtools } from "@tanstack/react-router-devtools";
import { Suspense, useEffect, type ReactNode } from "react";
import { DefaultCatchBoundary } from "../components/default-catch-boundary";
import Footer from "../components/footer";
import Header from "../components/header/header";
import { NotFound } from "../components/not-found";
import appCss from "../styles/app.css?url";

export const Route = createRootRoute({
  head: () => ({
    // Defaults for pages without their own; a page's tags replace these.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "theme-color", content: "#059669" },
      { name: "application-name", content: website_name },
      { property: "og:site_name", content: website_name },
      ...describePage(),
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
    scripts: [organizationJsonLdScript()],
  }),
  // `/use` and `/i/*` answer in src/server.ts, and server-handler routes
  // (robots.txt) before the router runs, so this never runs for them.
  beforeLoad: async () => ({ auth: await getRouteAuth() }),
  errorComponent: (props) => (
    <RootDocument>
      <DefaultCatchBoundary {...props} />
    </RootDocument>
  ),
  // Unmatched paths and every loader's `notFound()` land here, in place of
  // the layouts (no other route has a notFoundComponent), so it adds the
  // site's header and footer itself.
  notFoundComponent: () => (
    <>
      <Header />
      <main className="flex flex-1 flex-col">
        <NotFound />
      </main>
      <Footer />
    </>
  ),
  component: RootComponent,
});

function RootComponent() {
  const { auth } = Route.useRouteContext();
  useEffect(() => {
    rememberRouteAuth(auth);
  }, [auth]);

  return (
    <RootDocument>
      <Suspense>
        <Outlet />
      </Suspense>
    </RootDocument>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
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
