import HomeSignedOut from "@/components/home/home-signed-out";
import { authenticatedHomePath } from "@/lib/clerk-auth";
import { buildSeoMeta } from "@/lib/seo";
import { createFileRoute, redirect } from "@tanstack/react-router";

const homeDescription =
  "Instantly turn your website's hero sections into stunning OG images-no design skills needed. Boost brand visibility and drive clicks with automated, high-converting social previews.";

export const Route = createFileRoute("/_public/")({
  beforeLoad: ({ context }) => {
    if (context.auth.userId) {
      throw redirect({ to: authenticatedHomePath, statusCode: 302 });
    }
  },
  component: HomeSignedOut,
  head: () =>
    buildSeoMeta({
      description: homeDescription,
      path: "/",
    }),
});
