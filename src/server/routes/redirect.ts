import type { Context } from "elysia";
import Config from "@src/Config";

/**
 * Root route handler - redirects to signin page
 * TODO: Check auth and redirect to game if authenticated
 */
export const redirectToFrontend = ({ redirect }: Context) => {
  // TODO: Check if user is authenticated
  // if (authenticated) return redirect(Config.FRONTEND_ROUTE);
  return redirect(Config.PUBLIC_ROUTE);
};
