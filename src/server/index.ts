import { Elysia } from "elysia";
import { staticPlugin } from "@elysiajs/static";

import Config from "@src/Config";
import { apiRoutePluginImproved } from "./plugins/routeApiEnhanced";
import { redirectFromRootPluggin } from "./plugins/routeRoot";
import { publicRoutePlugin } from "./plugins/routePublic";
import { guardedRoutePlugin } from "./plugins/routeGuarded";

new Elysia()
  // Public assets
  .use(
    await staticPlugin({
      assets: Config.ASSETS_DIR_PATH,
      prefix: Config.ASSETS_ROUTE,
    }),
  )

  // Plugin-based routes
  .use(redirectFromRootPluggin)
  .use(apiRoutePluginImproved)
  .use(publicRoutePlugin)
  .use(guardedRoutePlugin)

  // WebSocket server
  //.ws("/ws", {
  //  message(ws, message) {
  //    ws.send(message);
  //  },
  //})

  .listen(Config.PORT);
