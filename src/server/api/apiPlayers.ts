import { dbModel } from "@db/model";
import { checkAuth } from "@utils/auth-guard";
import { ForbiddenError, UnauthorizedError } from "@utils/errors";
import type { ElysiaAuthContext } from "@serverTypes/index";
import { t, type Static } from "elysia";
import { PlayerStore } from "@dbstore/PlayerStore";
import { PlayerCardStore } from "@dbstore/PlayerCardStore";
import { tryError } from "@utils/tryError";

/**
 * All schemas for player endpoints
 */
export const apiPlayersSchemas = {
  updatePlayer: {
    params: t.Object({
      id: t.String(),
    }),
    body: t.Object({
      displayName: t.String({ minLength: 1, maxLength: 50 }),
    }),
  },
  getAllPlayers: {
    response: {
      200: t.Object({
        success: t.Boolean(),
        message: t.String(),
        data: t.Array(
          t.Object({
            ...dbModel.select.players,
          }),
        ),
      }),
    },
  },
  giveCardToPlayer: {
    body: t.Object({
      playerId: t.String(),
      cardId: t.String(),
      quantity: t.Number({ minimum: 1, maximum: 99 }),
    }),
    response: {
      200: t.Object({
        success: t.Boolean(),
        message: t.String(),
      }),
    },
  },
};

type UpdatePlayerParams = Static<typeof apiPlayersSchemas.updatePlayer.params>;
type UpdatePlayerBody = Static<typeof apiPlayersSchemas.updatePlayer.body>;
type GiveCardToPlayerBody = Static<typeof apiPlayersSchemas.giveCardToPlayer.body>;

/**
 * Update player display name
 * Players can only update their own display name
 */
export const apiUpdatePlayer = async ({
  jwt,
  cookie,
  params,
  body,
}: ElysiaAuthContext & {
  params: UpdatePlayerParams;
  body: UpdatePlayerBody;
}) => {
  const [result, error] = await tryError(async () => {
    // Check authentication
    const authUser = await checkAuth(jwt, cookie);

    if (!authUser) {
      throw new UnauthorizedError("Please sign in to continue");
    }

    // Update display name using PlayerStore (includes ownership verification)
    const updatedPlayer = await PlayerStore.updateDisplayName(
      params.id,
      body.displayName,
      authUser.id,
    );

    if (!updatedPlayer) {
      return {
        success: false,
        message: "Player not found",
        data: null,
      };
    }

    return {
      success: true,
      message: "Display name updated successfully",
      data: updatedPlayer,
    };
  });

  if (error) {
    if (error instanceof UnauthorizedError || error instanceof ForbiddenError) {
      throw error;
    }

    // Handle ownership error from PlayerStore
    if (
      error instanceof Error &&
      error.message === "You can only update your own profile"
    ) {
      throw new ForbiddenError(error.message);
    }

    console.error("Update player error:", error);
    return {
      success: false,
      message: "Failed to update display name",
      data: null,
    };
  }

  return result;
};

/**
 * Get all players
 * Returns all players from the database
 */
export const apiGetAllPlayers = async ({ jwt, cookie }: ElysiaAuthContext) => {
  const [result, error] = await tryError(async () => {
    // Check authentication
    const authUser = await checkAuth(jwt, cookie);

    if (!authUser) {
      throw new UnauthorizedError("Please sign in to continue");
    }

    // Get all players using PlayerStore
    const allPlayers = await PlayerStore.getAllPlayers();

    return {
      success: true,
      message: "Players retrieved successfully",
      data: allPlayers,
    };
  });

  if (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }

    console.error("Get players error:", error);
    return {
      success: false,
      message: "Failed to retrieve players",
      data: [],
    };
  }

  return result;
};

/**
 * Give cards to a player
 * Adds or increments card quantity in player's collection
 */
export const apiGiveCardToPlayer = async ({
  jwt,
  cookie,
  body,
}: ElysiaAuthContext & { body: GiveCardToPlayerBody }) => {
  const [result, error] = await tryError(async () => {
    // Check authentication
    const authUser = await checkAuth(jwt, cookie);

    if (!authUser) {
      throw new UnauthorizedError("Please sign in to continue");
    }

    const { playerId, cardId, quantity } = body;

    // Add card using PlayerCardStore (includes max 6 unique cards validation)
    const addResult = await PlayerCardStore.addCard(playerId, cardId, quantity);

    return {
      success: addResult.success,
      message: addResult.success
        ? `Successfully gave ${quantity}x card ${cardId} to player`
        : addResult.message,
    };
  });

  if (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }

    console.error("Give card to player error:", error);
    return {
      success: false,
      message: "Failed to give card to player",
    };
  }

  return result;
};
