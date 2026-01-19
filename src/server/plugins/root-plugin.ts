import Elysia from "elysia";

import Config from "@src/Config";
import { setupElysiaJWT, isAuthenticated } from "../utils/isAuthenticated";

export const redirectFromRootPluggin = new Elysia()
  .use(setupElysiaJWT)
  .get("/", async ({ cookie, redirect, jwt }) => {
    const token = cookie.auth?.value as string;
    const auth = isAuthenticated(jwt, token);
    if (!auth) {
      return redirect(Config.FRONTEND_ROUTE);
    }

    return redirect(Config.PUBLIC_ROUTE);
  });
