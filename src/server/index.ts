import { Elysia } from "elysia";
import { staticPlugin } from "@elysiajs/static";
import { serverTiming } from "@elysiajs/server-timing";

import Config from "@src/Config";
import { apiRoutePlugin } from "@plugins/routeApi";
import { redirectFromRootPluggin } from "@plugins/routeRoot";
import { publicRoutePlugin } from "@plugins/routePublic";
import { guardedRoutePlugin } from "@plugins/routeGuarded";
import logixlysia from "logixlysia";

const isDevelopment = Bun.env.NODE_ENV !== "production";

const app = new Elysia()
  // Logger - captures all requests/responses
  .use(
    logixlysia({
      config: {
        showStartupMessage: true,
        startupMessageFormat: "banner",
        timestamp: {
          translateTime: "yyyy-mm-dd HH:MM:ss.l",
        },
        logFilePath: "./logs/server.log",
        logRotation: {
          maxSize: "10m", // Rotate when file reaches 10MB
          maxFiles: "7d", // Keep logs for 7 days
          compress: true, // Compress rotated logs
        },
        ip: true,
        customLogFormat: isDevelopment
          ? "🦊 {now} {level} {duration} {method} {pathname} {status} {message} {ip}"
          : "{now} {level} {duration} {method} {pathname} {status} {ip}",
      },
    }),
  )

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
