import Elysia from "elysia";
import Config from "@src/Config";
import { setupElysiaJWT } from "@utils/isAuthenticated";
import { checkAuth } from "@utils/auth-guard";

export const redirectFromRootPluggin = new Elysia()
  .use(setupElysiaJWT)
  .get("/", async ({ cookie, redirect, jwt }) => {
    const user = await checkAuth(jwt, cookie);

    if (user) {
      // User is authenticated, redirect to game
      return redirect(Config.FRONTEND_ROUTE);
    }

    // User is not authenticated, redirect to public app
    return redirect(Config.PUBLIC_ROUTE);
  })
  .get("/signout", ({ cookie, redirect }) => {
    // Clear auth cookie
    if (cookie.auth) {
      cookie.auth.remove();
    }
    // Redirect to root, let root handler determine destination
    return redirect("/");
  });
