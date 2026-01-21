import { Elysia } from "elysia";
import logixlysia from "logixlysia";

/**
 * Setup Elysia Pino Logger Plugin
 * Makes logger available in route context via `logger`
 *
 * Usage in routes:
 * ```typescript
 * app.get('/route', ({ logger }) => {
 *   logger.info({ userId: 123 }, 'User action');
 *   return { success: true };
 * });
 * ```
 */
const isDevelopment = Bun.env.NODE_ENV !== "production";

export const Logixlysia = new Elysia({ name: "logixlysia" }).use(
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
);

/**
 * Export Pino logger type for use in route handlers
 * Usage: `logger: Logger`
 */
export type LoggerPino = typeof Logixlysia.store.pino;
