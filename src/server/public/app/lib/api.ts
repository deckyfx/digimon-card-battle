import { treaty } from "@elysiajs/eden";
import type { App } from "@src/server/index";

/**
 * Eden Treaty client for type-safe API calls
 * Provides full type inference from server routes
 *
 * Usage: Eden.api.auth.signin.post({ username, password })
 */
export const Eden = treaty<App>(window.location.origin);
