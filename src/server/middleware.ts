import { getSessionUser } from "@/server/auth";
import { createMiddleware } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";

export const authMiddleware = createMiddleware({ type: "function" }).server(
  async ({ next }) => {
    const user = await getSessionUser(getRequest());

    if (!user) {
      throw new Error("You must be signed in to perform this action.");
    }

    return next({ context: { userId: user.id } });
  },
);
