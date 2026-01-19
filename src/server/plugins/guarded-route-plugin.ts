import { Elysia } from "elysia";
import { staticPlugin } from "@elysiajs/static";
import { jwt } from "@elysiajs/jwt";
import Config from "@src/Config";
import { setupElysiaJWT, isAuthenticated } from "../utils/isAuthenticated";

/**
 * Frontend routes plugin
 * Handles React SPA serving for public and protected routes
 *
 * Note: Expects JWT plugin decorations (jwt, cookie) from parent Elysia instance
 */
export const guardedRoutePlugin = new Elysia({ prefix: Config.FRONTEND_ROUTE })
  .use(setupElysiaJWT)
  .get("/", () => {
    return Bun.file(`${Config.FRONTEND_DIST_PATH}index.html`);
  })
  .use(
    staticPlugin({
      assets: Config.FRONTEND_DIST_PATH,
      prefix: "/",
      alwaysStatic: true,
    }),
  );
