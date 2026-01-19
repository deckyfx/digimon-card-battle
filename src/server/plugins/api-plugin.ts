import { Elysia } from "elysia";
import { setupElysiaJWT } from "../utils/isAuthenticated";
import { apiSignup, apiSignupSchema } from "../api/apiSignup";
import { apiSignin, apiSigninSchema } from "../api/apiSignin";

/**
 * API routes plugin
 * Handles authentication and game API endpoints
 */
export const apiRoutePlugin = new Elysia({ prefix: "/api", cookie: {} })
  .use(setupElysiaJWT)
  .post("/signup", apiSignup, apiSignupSchema)
  .post("/signin", apiSignin, apiSigninSchema);
