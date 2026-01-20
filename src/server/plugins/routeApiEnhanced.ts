import { Elysia } from "elysia";
import { setupElysiaJWT } from "../utils/isAuthenticated";
import { apiSignup, apiSignupSchema } from "../api/apiSignup";
import { apiSignin, apiSigninSchema } from "../api/apiSignin";
import { apiMe } from "../api/apiMe";
import {
  apiGetUsers,
  apiUpdateUser,
  apiUpdateUserSchema,
  apiDeleteUser,
  apiDeleteUserSchema,
} from "../api/apiUsers";
import {
  apiGetPlayers,
  apiUpdatePlayer,
  apiUpdatePlayerSchema,
  apiDeletePlayer,
  apiDeletePlayerSchema,
} from "../api/apiPlayers";
import {
  apiGetMasterCards,
  apiCreateMasterCard,
  apiCreateMasterCardSchema,
  apiUpdateMasterCard,
  apiUpdateMasterCardSchema,
  apiDeleteMasterCard,
  apiDeleteMasterCardSchema,
} from "../api/apiMasterCards";
import {
  apiGetPlayerCards,
  apiCreatePlayerCard,
  apiCreatePlayerCardSchema,
  apiUpdatePlayerCard,
  apiUpdatePlayerCardSchema,
  apiDeletePlayerCard,
  apiDeletePlayerCardSchema,
} from "../api/apiPlayerCards";
import {
  apiGetPlayerDecks,
  apiGetPlayerDecksSchema,
  apiCreateDeck,
  apiCreateDeckSchema,
  apiUpdateDeck,
  apiUpdateDeckSchema,
  apiDeleteDeck,
  apiDeleteDeckSchema,
} from "../api/apiDecks";
import {
  apiGetPlayerPartners,
  apiGetPlayerPartnersSchema,
  apiCreatePartner,
  apiCreatePartnerSchema,
  apiUpdatePartner,
  apiUpdatePartnerSchema,
  apiDeletePartner,
  apiDeletePartnerSchema,
  apiAddPartnerExp,
  apiAddPartnerExpSchema,
} from "../api/apiPartners";
import { checkAuth } from "../utils/auth-guard";
import { checkAdmin } from "../utils/admin-guard";
import { UnauthorizedError, ForbiddenError } from "../utils/errors";
import type { ElysiaAuthContext } from "@src/server/types";

/**
 * Authentication guard as beforeHandle hook
 * Verifies user is authenticated
 */
async function authGuardHook({ jwt, cookie }: ElysiaAuthContext) {
  const user = await checkAuth(jwt, cookie);

  if (!user) {
    throw new UnauthorizedError("Please sign in to continue");
  }
}

/**
 * Admin guard as beforeHandle hook
 * Verifies user has admin privileges
 */
async function adminGuardHook({ jwt, cookie }: ElysiaAuthContext) {
  const isAdmin = await checkAdmin(jwt, cookie);

  if (!isAdmin) {
    throw new ForbiddenError("Admin access required");
  }
}

/**
 * Improved API routes plugin
 * Uses guards for cleaner authentication handling
 */
export const apiRoutePluginImproved = new Elysia({
  prefix: "/api",
  cookie: {},
})
  .use(setupElysiaJWT)

  // ========== Public Routes (No Auth Required) ==========
  .group("/auth", (app) =>
    app
      .post("/signup", apiSignup, apiSignupSchema)
      .post("/signin", apiSignin, apiSigninSchema)
  )

  // ========== Protected Routes (Auth Required) ==========
  // Apply auth guard to all these routes
  .guard({ beforeHandle: authGuardHook }, (app) =>
    app
      // User info
      .get("/me", apiMe)

      // Deck management (user's own decks)
      .group("/decks", (app) =>
        app
          .get("/player/:playerId", apiGetPlayerDecks, apiGetPlayerDecksSchema)
          .post("/", apiCreateDeck, apiCreateDeckSchema)
          .put("/:id", apiUpdateDeck, apiUpdateDeckSchema)
          .delete("/:id", apiDeleteDeck, apiDeleteDeckSchema)
      )

      // Partner management (user's own partners)
      .group("/partners", (app) =>
        app
          .get(
            "/player/:playerId",
            apiGetPlayerPartners,
            apiGetPlayerPartnersSchema
          )
          .post("/", apiCreatePartner, apiCreatePartnerSchema)
          .patch("/:id", apiUpdatePartner, apiUpdatePartnerSchema)
          .delete("/:id", apiDeletePartner, apiDeletePartnerSchema)
          .post("/:id/exp", apiAddPartnerExp, apiAddPartnerExpSchema)
      )

      // ========== Admin-Only Routes ==========
      // Apply admin guard on top of auth guard
      .guard({ beforeHandle: adminGuardHook }, (app) =>
        app
          // User management
          .group("/users", (app) =>
            app
              .get("/", apiGetUsers)
              .put("/:id", apiUpdateUser, apiUpdateUserSchema)
              .delete("/:id", apiDeleteUser, apiDeleteUserSchema)
          )

          // Player management
          .group("/players", (app) =>
            app
              .get("/", apiGetPlayers)
              .put("/:id", apiUpdatePlayer, apiUpdatePlayerSchema)
              .delete("/:id", apiDeletePlayer, apiDeletePlayerSchema)
          )

          // Master cards management
          .group("/master-cards", (app) =>
            app
              .get("/", apiGetMasterCards)
              .post("/", apiCreateMasterCard, apiCreateMasterCardSchema)
              .put(
                "/:number",
                apiUpdateMasterCard,
                apiUpdateMasterCardSchema
              )
              .delete(
                "/:number",
                apiDeleteMasterCard,
                apiDeleteMasterCardSchema
              )
          )

          // Player cards management
          .group("/player-cards", (app) =>
            app
              .get("/", apiGetPlayerCards)
              .post("/", apiCreatePlayerCard, apiCreatePlayerCardSchema)
              .put("/:id", apiUpdatePlayerCard, apiUpdatePlayerCardSchema)
              .delete("/:id", apiDeletePlayerCard, apiDeletePlayerCardSchema)
          )
      )
  )

  // ========== Error Handling ==========
  .onError(({ code, error, set }) => {
    // Custom application errors
    if (error instanceof UnauthorizedError) {
      set.status = 401;
      return {
        success: false,
        message: error.message,
        code: "UNAUTHORIZED",
      };
    }

    if (error instanceof ForbiddenError) {
      set.status = 403;
      return {
        success: false,
        message: error.message,
        code: "FORBIDDEN",
      };
    }

    // Elysia validation errors
    if (code === "VALIDATION") {
      set.status = 400;
      return {
        success: false,
        message: "Invalid request data",
        code: "VALIDATION_ERROR",
        details: error,
      };
    }

    // Route not found
    if (code === "NOT_FOUND") {
      set.status = 404;
      return {
        success: false,
        message: "Endpoint not found",
        code: "NOT_FOUND",
      };
    }

    // Fallback for unexpected errors
    console.error("API Error:", error);
    set.status = 500;
    return {
      success: false,
      message: "An unexpected error occurred",
      code: "INTERNAL_ERROR",
    };
  });
