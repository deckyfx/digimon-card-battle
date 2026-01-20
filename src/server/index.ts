import { Elysia } from "elysia";
import { staticPlugin } from "@elysiajs/static";
import { serverTiming } from "@elysiajs/server-timing";

import Config from "@src/Config";
import { apiRoutePlugin } from "./plugins/routeApi";
import { redirectFromRootPluggin } from "./plugins/routeRoot";
import { publicRoutePlugin } from "./plugins/routePublic";
import { guardedRoutePlugin } from "./plugins/routeGuarded";

const app = new Elysia()
  // Server timing for performance monitoring
  .use(serverTiming())

  // Public assets (global for entire app)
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
  .ws("/ws", {
   message(ws, message) {
     ws.send(message);
   },
  })

  .listen({
    port: Config.PORT,
    development: {
      hmr: true,
    },
  });

export type App = typeof app;
