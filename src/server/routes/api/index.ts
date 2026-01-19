import type Elysia from "elysia";

import { signupHandler } from "@server-routes/signup";
import { signinHandler } from "@server-routes/signin";

/**
 * API routes configuration
 * @param app - Elysia instance
 */
export const apiRoutes = (app: Elysia) =>
  app.post("/signup", signupHandler).post("/signin", signinHandler);
