import { Elysia } from "elysia";
import { staticPlugin } from "@elysiajs/static";

import Config from "@src/Config";
import { apiRoutePlugin } from "./plugins/api-plugin";
import { redirectFromRootPluggin } from "./plugins/root-plugin";
import { publicRoutePlugin } from "./plugins/public-route-plugin";
import { guardedRoutePlugin } from "./plugins/guarded-route-plugin";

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
  .use(apiRoutePlugin)
  .use(publicRoutePlugin)
  .use(guardedRoutePlugin)

  // WebSocket server
  //.ws("/ws", {
  //  message(ws, message) {
  //    ws.send(message);
  //  },
  //})

  .listen(Config.PORT);
