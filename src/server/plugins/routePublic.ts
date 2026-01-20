import { Elysia } from "elysia";
import { staticPlugin } from "@elysiajs/static";
import Config from "@src/Config";
import { setupElysiaJWT } from "../utils/isAuthenticated";
import { guestGuard } from "../utils/auth-guard";

/**
 * Public routes plugin
 * Handles React SPA serving for unauthenticated users (signin/signup pages)
 * Redirects to game if already authenticated
 */
export const publicRoutePlugin = new Elysia({ prefix: Config.PUBLIC_ROUTE })
  .use(setupElysiaJWT)
  .get(
    "/",
    () => {
      return Bun.file(`${Config.PUBLIC_DIST_PATH}index.html`);
    },
    {
      beforeHandle: guestGuard,
    },
  )
  .use(
    staticPlugin({
      assets: Config.PUBLIC_DIST_PATH,
      prefix: "/",
      alwaysStatic: true,
    }),
  );
