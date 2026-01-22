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
  getPlayerById: {
    params: t.Object({
      id: t.String(),
    }),
    response: {
      200: t.Object({
        success: t.Boolean(),
        message: t.String(),
        data: t.Nullable(
          t.Object({
            ...dbModel.select.players,
          })
        ),
      }),
    },
  },
  updatePlayer: {
    params: t.Object({
      id: t.String(),
    }),
    body: t.Object({
      displayName: t.String({ minLength: 1, maxLength: 50 }),
    }),
  },
  getAllPlayers: {
    query: t.Object({
      limit: t.Optional(t.Number({ minimum: 1, maximum: 100 })),
    }),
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

type GetPlayerByIdParams = Static<typeof apiPlayersSchemas.getPlayerById.params>;
type UpdatePlayerParams = Static<typeof apiPlayersSchemas.updatePlayer.params>;
type UpdatePlayerBody = Static<typeof apiPlayersSchemas.updatePlayer.body>;
type GiveCardToPlayerBody = Static<typeof apiPlayersSchemas.giveCardToPlayer.body>;

/**
 * Get player by ID
 * Returns player data for a specific player ID
 */
export const apiGetPlayerById = async ({
  jwt,
  cookie,
  params,
}: ElysiaAuthContext & { params: GetPlayerByIdParams }) => {
  const [result, error] = await tryError(async () => {
    // Check authentication
    const authUser = await checkAuth(jwt, cookie);

    if (!authUser) {
      throw new UnauthorizedError("Please sign in to continue");
    }

    // Get player using PlayerStore
    const player = await PlayerStore.findById(params.id);

    if (!player) {
      return {
        success: false,
        message: "Player not found",
        data: null,
      };
    }

    return {
      success: true,
      message: "Player retrieved successfully",
      data: player,
    };
  });

  if (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }

    console.error("Get player by ID error:", error);
    return {
      success: false,
      message: "Failed to retrieve player",
      data: null,
    };
  }

  return result;
};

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

type GetAllPlayersQuery = Static<typeof apiPlayersSchemas.getAllPlayers.query>;

/**
 * Get all players
 * Returns all players from the database (optionally limited)
 */
export const apiGetAllPlayers = async ({
  jwt,
  cookie,
  query,
}: ElysiaAuthContext & { query: GetAllPlayersQuery }) => {
  const [result, error] = await tryError(async () => {
    // Check authentication
    const authUser = await checkAuth(jwt, cookie);

    if (!authUser) {
      throw new UnauthorizedError("Please sign in to continue");
    }

    // Get players using PlayerStore with optional limit
    const allPlayers = await PlayerStore.getAllPlayers(query.limit);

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
