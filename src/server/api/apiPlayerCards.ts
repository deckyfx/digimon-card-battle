import { checkAuth } from "@utils/auth-guard";
import { UnauthorizedError } from "@utils/errors";
import type { ElysiaAuthContext } from "@serverTypes/index";
import { t, type Static } from "elysia";
import { PlayerCardStore } from "@dbstore/PlayerCardStore";
import { dbModel } from "@db/model";

/**
 * Schema for getting player's card inventory
 */
export const apiGetPlayerCardsSchema = {
  params: t.Object({
    playerId: t.String(),
  }),
  response: {
    200: t.Object({
      success: t.Boolean(),
      message: t.String(),
      data: t.Array(
        t.Object({
          ...dbModel.select.playerCards,
          card: t.Object({
            ...dbModel.select.masterCards,
          }),
          inDeckCount: t.Number(),
        }),
      ),
    }),
  },
};

type GetPlayerCardsParams = Static<typeof apiGetPlayerCardsSchema.params>;

/**
 * Get player's card inventory with deck usage information
 * Shows all owned cards with quantity and how many are in decks
 */
export const apiGetPlayerCards = async ({
  jwt,
  cookie,
  params,
}: ElysiaAuthContext & { params: GetPlayerCardsParams }) => {
  try {
    // Check authentication
    const authUser = await checkAuth(jwt, cookie);

    if (!authUser) {
      throw new UnauthorizedError("Please sign in to continue");
    }

    // Get player cards with deck counts
    const cards = await PlayerCardStore.getPlayerCards(params.playerId);

    return {
      success: true,
      message: "Player cards retrieved successfully",
      data: cards,
    };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }

    console.error("Get player cards error:", error);
    return {
      success: false,
      message: "Failed to retrieve player cards",
      data: [],
    };
  }
};

/**
 * Schema for removing card from inventory
 */
export const apiRemovePlayerCardSchema = {
  params: t.Object({
    playerId: t.String(),
    cardId: t.String(),
  }),
  body: t.Object({
    quantity: t.Optional(t.Number({ minimum: 1 })),
  }),
  response: {
    200: t.Object({
      success: t.Boolean(),
      message: t.String(),
    }),
  },
};

type RemovePlayerCardParams = Static<typeof apiRemovePlayerCardSchema.params>;
type RemovePlayerCardBody = Static<typeof apiRemovePlayerCardSchema.body>;

/**
 * Remove card from player's inventory
 * Prevents removal if card is in decks
 */
export const apiRemovePlayerCard = async ({
  jwt,
  cookie,
  params,
  body,
}: ElysiaAuthContext & {
  params: RemovePlayerCardParams;
  body: RemovePlayerCardBody;
}) => {
  try {
    // Check authentication
    const authUser = await checkAuth(jwt, cookie);

    if (!authUser) {
      throw new UnauthorizedError("Please sign in to continue");
    }

    // Remove card using PlayerCardStore
    const result = await PlayerCardStore.removeCard(
      params.playerId,
      params.cardId,
      body.quantity || 1,
    );

    return result;
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }

    console.error("Remove player card error:", error);
    return {
      success: false,
      message: "Failed to remove card",
    };
  }
};
