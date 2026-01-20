import { treaty } from "@elysiajs/eden";
import type { App } from "@src/server/index";

/**
 * Eden Treaty client for type-safe API calls
 * Provides full type inference from server routes
 */
export const api = treaty<App>(window.location.origin);
