import { Elysia } from "elysia";
import logixlysia from "logixlysia";

const isDevelopment = Bun.env.NODE_ENV !== "production";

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
export const LogixlysiaPino = new Elysia({ name: "logixlysia" }).use(
  logixlysia({
    config: {
      pino: {
        level: "info",
      },
    },
  }),
);

/**
 * Export Pino logger type for use in route handlers
 * Usage: `logger: Logger`
 */
export type LoggerPino = typeof LogixlysiaPino.store.pino;
