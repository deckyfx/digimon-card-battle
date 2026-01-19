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

/**
 * API routes plugin
 * Handles authentication and game API endpoints
 */
export const apiRoutePlugin = new Elysia({ prefix: "/api", cookie: {} })
  .use(setupElysiaJWT)
  // Auth routes
  .post("/signup", apiSignup, apiSignupSchema)
  .post("/signin", apiSignin, apiSigninSchema)
  .get("/me", apiMe)
  // User management routes (admin only)
  .get("/users", apiGetUsers)
  .put("/users/:id", apiUpdateUser, apiUpdateUserSchema)
  .delete("/users/:id", apiDeleteUser, apiDeleteUserSchema)
  // Player management routes (admin only)
  .get("/players", apiGetPlayers)
  .put("/players/:id", apiUpdatePlayer, apiUpdatePlayerSchema)
  .delete("/players/:id", apiDeletePlayer, apiDeletePlayerSchema)
  // Master card management routes (admin only)
  .get("/master-cards", apiGetMasterCards)
  .post("/master-cards", apiCreateMasterCard, apiCreateMasterCardSchema)
  .put("/master-cards/:number", apiUpdateMasterCard, apiUpdateMasterCardSchema)
  .delete(
    "/master-cards/:number",
    apiDeleteMasterCard,
    apiDeleteMasterCardSchema,
  )
  // Player card management routes (admin only)
  .get("/player-cards", apiGetPlayerCards)
  .post("/player-cards", apiCreatePlayerCard, apiCreatePlayerCardSchema)
  .put("/player-cards/:id", apiUpdatePlayerCard, apiUpdatePlayerCardSchema)
  .delete("/player-cards/:id", apiDeletePlayerCard, apiDeletePlayerCardSchema)
  // Deck management routes
  .get("/decks/player/:playerId", apiGetPlayerDecks, apiGetPlayerDecksSchema)
  .post("/decks", apiCreateDeck, apiCreateDeckSchema)
  .put("/decks/:id", apiUpdateDeck, apiUpdateDeckSchema)
  .delete("/decks/:id", apiDeleteDeck, apiDeleteDeckSchema)
  // Partner management routes
  .get("/partners/player/:playerId", apiGetPlayerPartners, apiGetPlayerPartnersSchema)
  .post("/partners", apiCreatePartner, apiCreatePartnerSchema)
  .patch("/partners/:id", apiUpdatePartner, apiUpdatePartnerSchema)
  .delete("/partners/:id", apiDeletePartner, apiDeletePartnerSchema)
  .post("/partners/:id/exp", apiAddPartnerExp, apiAddPartnerExpSchema);
