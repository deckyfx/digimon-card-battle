import { Elysia } from "elysia";
import Config from "@src/Config";
import { ElysiaJWT } from "@utils/isAuthenticated";
import { authGuard } from "@utils/auth-guard";
import index from "@public/index.html";

/**
 * Frontend routes plugin
 * Handles React SPA serving for protected routes with JWT authentication
 */
export const guardedRoutePlugin = new Elysia({ prefix: Config.FRONTEND_ROUTE })
  .use(ElysiaJWT)
  .get("/", index, {
    beforeHandle: authGuard,
  })
  .get("/*", index, {
    beforeHandle: authGuard,
  });
