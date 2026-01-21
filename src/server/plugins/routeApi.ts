import { Elysia } from "elysia";
import { ElysiaJWT } from "@utils/isAuthenticated";
import { apiSignup, apiSignupSchema } from "@api/apiSignup";
import { apiSignin, apiSigninSchema } from "@api/apiSignin";
import { apiMe } from "@api/apiMe";
import {
  apiUpdatePlayer,
  apiGetAllPlayers,
  apiGiveCardToPlayer,
  apiPlayersSchemas,
} from "@api/apiPlayers";
import {
  apiGetAllMasterCards,
  apiGetAllMasterCardsSchema,
} from "@api/apiMasterCards";
import {
  apiGetPlayerDecks,
  apiCreateDeck,
  apiUpdateDeckCards,
  apiRenameDeck,
  apiDeleteDeck,
  apiSetActiveDeck,
  apiDecksSchemas,
} from "@api/apiDecks";
import {
  apiGetPlayerCards,
  apiGetPlayerCardsSchema,
  apiRemovePlayerCard,
  apiRemovePlayerCardSchema,
} from "@api/apiPlayerCards";
import {
  apiGetPlayerPartners,
  apiCreatePartner,
  apiUpdatePartner,
  apiDeletePartner,
  apiAddPartnerExp,
  apiPartnersSchemas,
} from "@api/apiPartners";
import { checkAuth } from "@utils/auth-guard";
import { UnauthorizedError, ForbiddenError } from "@utils/errors";
import type { ElysiaAuthContext } from "@serverTypes/index";
import { LogixlysiaPino } from "../utils/logixlysiaPino";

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
 * API routes plugin
 * Uses guards for cleaner authentication handling
 */
export const apiRoutePlugin = new Elysia({
  prefix: "/api",
  cookie: {},
})
  .use(ElysiaJWT)
  .use(LogixlysiaPino)

  // ========== Public Routes (No Auth Required) ==========
  .group("/auth", (app) =>
    app
      .post("/signup", apiSignup, apiSignupSchema)
      .post("/signin", apiSignin, apiSigninSchema),
  )

  // ========== Protected Routes (Auth Required) ==========
  // Apply auth guard to all these routes
  .guard({ beforeHandle: authGuardHook }, (app) =>
    app
      // User info
      .get("/me", apiMe)

      // Player management
      .group("/players", (app) =>
        app
          .get("/", apiGetAllPlayers, apiPlayersSchemas.getAllPlayers)
          .put("/:id", apiUpdatePlayer, apiPlayersSchemas.updatePlayer)
          .post("/give-card", apiGiveCardToPlayer, apiPlayersSchemas.giveCardToPlayer),
      )

      // Master cards
      .group("/master-cards", (app) =>
        app.get("/", apiGetAllMasterCards, apiGetAllMasterCardsSchema),
      )

      // Player card inventory
      .group("/player-cards", (app) =>
        app
          .get("/:playerId", apiGetPlayerCards, apiGetPlayerCardsSchema)
          .delete(
            "/:playerId/:cardId",
            apiRemovePlayerCard,
            apiRemovePlayerCardSchema,
          ),
      )

      // Deck management (user's own decks)
      .group("/decks", (app) =>
        app
          .get("/player/:playerId", apiGetPlayerDecks, apiDecksSchemas.getPlayerDecks)
          .post("/player/:playerId", apiCreateDeck, apiDecksSchemas.createDeck)
          .put("/update/:deckId/cards", apiUpdateDeckCards, apiDecksSchemas.updateDeckCards)
          .put("/update/:deckId/rename", apiRenameDeck, apiDecksSchemas.renameDeck)
          .delete("/delete/:deckId", apiDeleteDeck, apiDecksSchemas.deleteDeck)
          .post(
            "/player/:playerId/active",
            apiSetActiveDeck,
            apiDecksSchemas.setActiveDeck,
          ),
      )

      // Partner management (user's own partners)
      .group("/partners", (app) =>
        app
          .get(
            "/player/:playerId",
            apiGetPlayerPartners,
            apiPartnersSchemas.getPlayerPartners,
          )
          .post("/", apiCreatePartner, apiPartnersSchemas.createPartner)
          .patch("/:id", apiUpdatePartner, apiPartnersSchemas.updatePartner)
          .delete("/:id", apiDeletePartner, apiPartnersSchemas.deletePartner)
          .post("/:id/exp", apiAddPartnerExp, apiPartnersSchemas.addPartnerExp),
      ),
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
