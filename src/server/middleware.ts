import { auth } from "@clerk/tanstack-react-start/server";
import { createMiddleware } from "@tanstack/react-start";

export const authMiddleware = createMiddleware({ type: "function" }).server(
  async ({ next }) => {
    const { userId } = await auth();

    if (!userId) {
      throw new Error("You must be signed in to perform this action.");
    }

    return next({ context: { userId } });
  },
);
