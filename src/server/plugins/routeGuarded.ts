import { Elysia } from "elysia";
import { staticPlugin } from "@elysiajs/static";
import Config from "@src/Config";
import { setupElysiaJWT } from "../utils/isAuthenticated";
import { authGuard } from "../utils/auth-guard";

/**
 * Frontend routes plugin
 * Handles React SPA serving for protected routes with JWT authentication
 */
export const guardedRoutePlugin = new Elysia({ prefix: Config.FRONTEND_ROUTE })
  .use(setupElysiaJWT)
  .get(
    "/",
    () => {
      return Bun.file(`${Config.FRONTEND_DIST_PATH}index.html`);
    },
    {
      beforeHandle: authGuard,
    },
  )
  .use(
    staticPlugin({
      assets: Config.FRONTEND_DIST_PATH,
      prefix: "/",
      alwaysStatic: true,
    }),
  );
