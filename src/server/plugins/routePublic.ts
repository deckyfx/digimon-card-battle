import { Elysia } from "elysia";
import Config from "@src/Config";
import { setupElysiaJWT } from "@utils/isAuthenticated";
import { guestGuard } from "@utils/auth-guard";

import index from "@public/public.html";

/**
 * Public routes plugin
 * Handles React SPA serving for unauthenticated users (signin/signup pages)
 * Redirects to game if already authenticated
 */
export const publicRoutePlugin = new Elysia({ prefix: Config.PUBLIC_ROUTE })
  .use(setupElysiaJWT)
  .get("/", index, {
    beforeHandle: guestGuard,
  })
  .get("/*", index, {
    beforeHandle: guestGuard,
  });
