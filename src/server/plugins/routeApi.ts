import { Elysia } from "elysia";
import { ElysiaJWT } from "@utils/isAuthenticated";
import { apiSignup, apiSignupSchema } from "@api/apiSignup";
import { apiSignin, apiSigninSchema } from "@api/apiSignin";
import { apiMe } from "@api/apiMe";
import {
  apiGetPlayerById,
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
  apiUpdateDeckSortMode,
  apiDecksSchemas,
} from "@api/apiDecks";
import {
  apiGetPlayerCards,
  apiGetPlayerCardsSchema,
  apiGetPlayerCardsPaginated,
  apiGetPlayerCardsPaginatedSchema,
  apiRemovePlayerCard,
  apiRemovePlayerCardSchema,
} from "@api/apiPlayerCards";
import {
  apiGetPlayerPartners,
  apiGetPartner,
  apiRegisterPartner,
  apiSetActiveArmor,
  apiDeletePartner,
  apiAddPartnerExp,
  apiGetAvailablePartners,
  apiRegisterArmor,
  apiUpdateStatCorrections,
  apiUpdateEffectOverrides,
  apiPartnersSchemas,
} from "@api/apiPartners";
import {
  apiAdminGiftCard,
  apiAdminGiftCardSchema,
  apiAdminGiftAllCards,
  apiAdminGiftAllCardsSchema,
  apiAdminResetPlayer,
  apiAdminResetPlayerSchema,
  apiAdminBanPlayer,
  apiAdminBanPlayerSchema,
  apiAdminUnbanPlayer,
  apiAdminUnbanPlayerSchema,
} from "@api/apiAdmin";
import {
  apiCreateRoom,
  apiGetRoom,
  apiGetCurrentBattle,
  apiGetGameData,
  apiPurgeRooms,
  apiBattleSchemas,
} from "@api/apiBattle";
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
          .get("/:id", apiGetPlayerById, apiPlayersSchemas.getPlayerById)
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
          .get(
            "/paginated/:playerId",
            apiGetPlayerCardsPaginated,
            apiGetPlayerCardsPaginatedSchema,
          )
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
          .put("/update/:deckId/sortmode", apiUpdateDeckSortMode, apiDecksSchemas.updateDeckSortMode)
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
          .get(
            "/available/:playerId",
            apiGetAvailablePartners,
            apiPartnersSchemas.getAvailablePartners,
          )
          .get("/:id", apiGetPartner, apiPartnersSchemas.getPartner)
          .post("/", apiRegisterPartner, apiPartnersSchemas.registerPartner)
          .post("/:id/register-armor", apiRegisterArmor, apiPartnersSchemas.registerArmor)
          .patch("/:id/armor", apiSetActiveArmor, apiPartnersSchemas.setActiveArmor)
          .patch("/:id/corrections", apiUpdateStatCorrections, apiPartnersSchemas.updateStatCorrections)
          .patch("/:id/overrides", apiUpdateEffectOverrides, apiPartnersSchemas.updateEffectOverrides)
          .delete("/:id", apiDeletePartner, apiPartnersSchemas.deletePartner)
          .post("/:id/exp", apiAddPartnerExp, apiPartnersSchemas.addPartnerExp),
      )

      // Battle operations
      .group("/battle", (app) =>
        app
          .post("/rooms", apiCreateRoom, apiBattleSchemas.createRoom)
          .get("/rooms/:roomId", apiGetRoom, apiBattleSchemas.getRoom)
          .get("/game-data/:roomId", apiGetGameData, apiBattleSchemas.getGameData)
          .get("/current", apiGetCurrentBattle, apiBattleSchemas.getCurrentBattle)
          .post("/purge-rooms", apiPurgeRooms, apiBattleSchemas.purgeRooms),
      )

      // Admin operations
      .group("/admin", (app) =>
        app
          .post("/giftcard", apiAdminGiftCard, apiAdminGiftCardSchema)
          .post("/giftallcards", apiAdminGiftAllCards, apiAdminGiftAllCardsSchema)
          .post("/resetplayer", apiAdminResetPlayer, apiAdminResetPlayerSchema)
          .post("/banplayer", apiAdminBanPlayer, apiAdminBanPlayerSchema)
          .post("/unbanplayer", apiAdminUnbanPlayer, apiAdminUnbanPlayerSchema),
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
