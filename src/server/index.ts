import { Elysia } from "elysia";
import { staticPlugin } from "@elysiajs/static";

import Config from "@src/Config";
import { redirectToFrontend } from "@server-routes/redirect";
import { serveFrontend } from "@server-routes/frontend";
import { apiRoutes } from "@server-routes/api";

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
  // Front End endpoints
  .get("/", redirectToFrontend)
  .get(Config.FRONTEND_ROUTE, serveFrontend)
  // Front End static assets (JS, CSS, etc.) - registered after HTML route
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
