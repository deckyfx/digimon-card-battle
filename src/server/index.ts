import { Elysia } from "elysia";
import { staticPlugin } from "@elysiajs/static";

import Config from "@src/Config";
import { redirectToFrontend } from "@server-routes/redirect";
import { serveFrontend } from "@server-routes/frontend";
import { servePublicApp } from "@server-routes/public-app";
import { apiRoutes } from "@server-routes/api";
// import { authGuard } from "@server-middleware/auth-guard";

new Elysia()
  // Public assets
  .use(
    await staticPlugin({
      assets: Config.ASSETS_DIR_PATH,
      prefix: Config.ASSETS_ROUTE,
    }),
  )

  // Routes
  // API endpoints
  .group("/api", apiRoutes as any)

  // Redirect guard
  .get("/", redirectToFrontend)

  // Public React SPA
  .get(Config.PUBLIC_ROUTE, servePublicApp)
  .use(
    staticPlugin({
      assets: Config.PUBLIC_DIST_PATH,
      prefix: Config.PUBLIC_ROUTE,
      alwaysStatic: true,
    }),
  )

  // Guarded React SPA
  .get(Config.FRONTEND_ROUTE, serveFrontend)
  .use(
    staticPlugin({
      assets: Config.FRONTEND_DIST_PATH,
      prefix: Config.FRONTEND_ROUTE,
      alwaysStatic: true,
    }),
  )

  // Init websocket server
  .ws("/ws", {
    message(ws, message) {
      ws.send(message);
    },
  })
  .listen(Config.PORT);
