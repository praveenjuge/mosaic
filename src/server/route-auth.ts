import type { RouteAuth } from "@/lib/auth";
import { getSessionUser } from "@/server/auth";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";

export const fetchRouteAuth = createServerFn().handler(
  async (): Promise<RouteAuth> => {
    const user = await getSessionUser(getRequest());
    return { userId: user?.id ?? null, email: user?.email ?? null };
  },
);
