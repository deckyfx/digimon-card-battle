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
export const publicRoutePlugin = new Elysia({ prefix: Config.PUBLIC_ROUTE })
  .use(setupElysiaJWT)
  .get("/", () => {
    return Bun.file(`${Config.PUBLIC_DIST_PATH}index.html`);
  })
  .use(
    staticPlugin({
      assets: Config.PUBLIC_DIST_PATH,
      prefix: "/",
      alwaysStatic: true,
    }),
  );
