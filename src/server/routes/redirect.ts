import type { Context } from "elysia";
import Config from "@src/Config";

/**
 * Root route handler - redirects to frontend route
 */
export const redirectToFrontend = ({ redirect }: Context) => {
  return redirect(Config.FRONTEND_ROUTE);
};
