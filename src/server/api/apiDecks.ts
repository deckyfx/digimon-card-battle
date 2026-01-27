import { checkAuth } from "@utils/auth-guard";
import { UnauthorizedError } from "@utils/errors";
import type { ElysiaAuthContext } from "@serverTypes/index";
import { t, type Static } from "elysia";
import { DeckStore } from "@dbstore/DeckStore";
import { dbModel } from "@db/model";
import { tryError } from "@utils/tryError";
import { SortDeckBy } from "@src/types";
/**
 * All schemas for deck endpoints
 */
export const apiDecksSchemas = {
  getPlayerDecks: {
    params: t.Object({
      playerId: t.String(),
    }),
    response: {
      200: t.Object({
        success: t.Boolean(),
        message: t.String(),
        data: t.Array(
          t.Object({
            ...dbModel.select.playerDecks,
            cards: t.Array(t.String()),
            stats: t.Object({
              totalCards: t.Number(),
              digimonCount: t.Number(),
              optionCount: t.Number(),
              fireCount: t.Number(),
              iceCount: t.Number(),
              natureCount: t.Number(),
              darknessCount: t.Number(),
              rareCount: t.Number(),
              rCount: t.Number(),
              cCount: t.Number(),
              uCount: t.Number(),
              isValid: t.Boolean(),
              isComplete: t.Boolean(),
            }),
          }),
        ),
      }),
    },
  },
  createDeck: {
    params: t.Object({
      playerId: t.String(),
    }),
    body: t.Object({
      name: t.String({ minLength: 1, maxLength: 50 }),
    }),
    response: {
      200: t.Object({
        success: t.Boolean(),
        message: t.String(),
        data: t.Optional(
          t.Object({
            ...dbModel.select.playerDecks,
            cards: t.Array(t.String()),
            stats: t.Object({
              totalCards: t.Number(),
              digimonCount: t.Number(),
              optionCount: t.Number(),
              fireCount: t.Number(),
              iceCount: t.Number(),
              natureCount: t.Number(),
              darknessCount: t.Number(),
              rareCount: t.Number(),
              rCount: t.Number(),
              cCount: t.Number(),
              uCount: t.Number(),
              isValid: t.Boolean(),
              isComplete: t.Boolean(),
            }),
          }),
        ),
      }),
    },
  },
  updateDeckCards: {
    params: t.Object({
      deckId: t.String(),
    }),
    body: t.Object({
      playerId: t.String(),
      cards: t.Array(t.String(), { minItems: 30, maxItems: 30 }),
    }),
    response: {
      200: t.Object({
        success: t.Boolean(),
        message: t.String(),
        data: t.Optional(
          t.Object({
            ...dbModel.select.playerDecks,
            cards: t.Array(t.String()),
            stats: t.Object({
              totalCards: t.Number(),
              digimonCount: t.Number(),
              optionCount: t.Number(),
              fireCount: t.Number(),
              iceCount: t.Number(),
              natureCount: t.Number(),
              darknessCount: t.Number(),
              rareCount: t.Number(),
              rCount: t.Number(),
              cCount: t.Number(),
              uCount: t.Number(),
              isValid: t.Boolean(),
              isComplete: t.Boolean(),
            }),
          }),
        ),
      }),
    },
  },
  renameDeck: {
    params: t.Object({
      deckId: t.String(),
    }),
    body: t.Object({
      name: t.String({ minLength: 1, maxLength: 50 }),
    }),
    response: {
      200: t.Object({
        success: t.Boolean(),
        message: t.String(),
        data: t.Optional(
          t.Object({
            ...dbModel.select.playerDecks,
          }),
        ),
      }),
    },
  },
  deleteDeck: {
    params: t.Object({
      deckId: t.String(),
    }),
    body: t.Object({
      playerId: t.String(),
    }),
    response: {
      200: t.Object({
        success: t.Boolean(),
        message: t.String(),
      }),
    },
  },
  setActiveDeck: {
    params: t.Object({
      playerId: t.String(),
    }),
    body: t.Object({
      deckId: t.Union([t.String(), t.Null()]),
    }),
    response: {
      200: t.Object({
        success: t.Boolean(),
        message: t.String(),
      }),
    },
  },
  updateDeckSortMode: {
    params: t.Object({
      deckId: t.String(),
    }),
    body: t.Object({
      sortMode: t.Union([
        t.Literal(SortDeckBy.Id),
        t.Literal(SortDeckBy.Rank),
        t.Literal(SortDeckBy.Specialty),
        t.Literal(SortDeckBy.Type),
      ]),
    }),
    response: {
      200: t.Object({
        success: t.Boolean(),
        message: t.String(),
        data: t.Optional(
          t.Object({
            ...dbModel.select.playerDecks,
            cards: t.Array(t.String()),
            stats: t.Object({
              totalCards: t.Number(),
              digimonCount: t.Number(),
              optionCount: t.Number(),
              fireCount: t.Number(),
              iceCount: t.Number(),
              natureCount: t.Number(),
              darknessCount: t.Number(),
              rareCount: t.Number(),
              rCount: t.Number(),
              cCount: t.Number(),
              uCount: t.Number(),
              isValid: t.Boolean(),
              isComplete: t.Boolean(),
            }),
          }),
        ),
      }),
    },
  },
};

type GetPlayerDecksParams = Static<
  typeof apiDecksSchemas.getPlayerDecks.params
>;
type CreateDeckParams = Static<typeof apiDecksSchemas.createDeck.params>;
type CreateDeckBody = Static<typeof apiDecksSchemas.createDeck.body>;
type UpdateDeckCardsParams = Static<
  typeof apiDecksSchemas.updateDeckCards.params
>;
type UpdateDeckCardsBody = Static<typeof apiDecksSchemas.updateDeckCards.body>;
type RenameDeckParams = Static<typeof apiDecksSchemas.renameDeck.params>;
type RenameDeckBody = Static<typeof apiDecksSchemas.renameDeck.body>;
type DeleteDeckParams = Static<typeof apiDecksSchemas.deleteDeck.params>;
type DeleteDeckBody = Static<typeof apiDecksSchemas.deleteDeck.body>;
type SetActiveDeckParams = Static<typeof apiDecksSchemas.setActiveDeck.params>;
type SetActiveDeckBody = Static<typeof apiDecksSchemas.setActiveDeck.body>;
type UpdateDeckSortModeParams = Static<
  typeof apiDecksSchemas.updateDeckSortMode.params
>;
type UpdateDeckSortModeBody = Static<
  typeof apiDecksSchemas.updateDeckSortMode.body
>;
// ✅ Type check: UpdateDeckSortModeBody["sortMode"] is now properly typed as "id" | "rank" | "specialty" | "type"
// This matches SortDeckBy type from @src/types, so no type cast needed!

/**
 * Get all decks for a player with cards and statistics
 */
export const apiGetPlayerDecks = async ({
  jwt,
  cookie,
  params,
}: ElysiaAuthContext & { params: GetPlayerDecksParams }) => {
  const [result, error] = await tryError(async () => {
    // Check authentication
    const authUser = await checkAuth(jwt, cookie);

    if (!authUser) {
      throw new UnauthorizedError("Please sign in to continue");
    }

    // Get decks with details using DeckStore
    const decks = await DeckStore.getPlayerDecks(params.playerId);

    return {
      success: true,
      message: "Player decks retrieved successfully",
      data: decks,
    };
  });

  if (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }

    console.error("Get player decks error:", error);
    return {
      success: false,
      message: "Failed to retrieve player decks",
      data: [],
    };
  }

  return result;
};

/**
 * Schema for creating a new deck
 */

/**
 * Create a new deck for player
 */
export const apiCreateDeck = async ({
  jwt,
  cookie,
  params,
  body,
}: ElysiaAuthContext & {
  params: CreateDeckParams;
  body: CreateDeckBody;
}) => {
  const [result, error] = await tryError(async () => {
    // Check authentication
    const authUser = await checkAuth(jwt, cookie);

    if (!authUser) {
      throw new UnauthorizedError("Please sign in to continue");
    }

    // Create deck using DeckStore
    const deck = await DeckStore.createDeck(params.playerId, body.name);

    return {
      success: true,
      message: "Deck created successfully",
      data: deck,
    };
  });

  if (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }

    console.error("Create deck error:", error);
    return {
      success: false,
      message: error instanceof Error ? error.message : "Failed to create deck",
      data: undefined,
    };
  }

  return result;
};

/**
 * Schema for updating deck cards
 */

/**
 * Update deck cards with validation
 */
export const apiUpdateDeckCards = async ({
  jwt,
  cookie,
  params,
  body,
}: ElysiaAuthContext & {
  params: UpdateDeckCardsParams;
  body: UpdateDeckCardsBody;
}) => {
  const [result, error] = await tryError(async () => {
    // Check authentication
    const authUser = await checkAuth(jwt, cookie);

    if (!authUser) {
      throw new UnauthorizedError("Please sign in to continue");
    }

    // Update deck cards using DeckStore
    const deck = await DeckStore.updateDeckCards(
      params.deckId,
      body.cards,
      body.playerId,
    );

    return {
      success: true,
      message: "Deck updated successfully",
      data: deck,
    };
  });

  if (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }

    console.error("Update deck cards error:", error);
    return {
      success: false,
      message: error instanceof Error ? error.message : "Failed to update deck",
      data: undefined,
    };
  }

  return result;
};

/**
 * Schema for renaming a deck
 */

/**
 * Rename a deck
 */
export const apiRenameDeck = async ({
  jwt,
  cookie,
  params,
  body,
}: ElysiaAuthContext & {
  params: RenameDeckParams;
  body: RenameDeckBody;
}) => {
  const [result, error] = await tryError(async () => {
    // Check authentication
    const authUser = await checkAuth(jwt, cookie);

    if (!authUser) {
      throw new UnauthorizedError("Please sign in to continue");
    }

    // Rename deck using DeckStore
    const deck = await DeckStore.renameDeck(params.deckId, body.name);

    if (!deck) {
      return {
        success: false,
        message: "Deck not found",
        data: undefined,
      };
    }

    return {
      success: true,
      message: "Deck renamed successfully",
      data: deck,
    };
  });

  if (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }

    console.error("Rename deck error:", error);
    return {
      success: false,
      message: "Failed to rename deck",
      data: undefined,
    };
  }

  return result;
};

/**
 * Schema for deleting a deck
 */

/**
 * Delete a deck
 */
export const apiDeleteDeck = async ({
  jwt,
  cookie,
  params,
  body,
}: ElysiaAuthContext & {
  params: DeleteDeckParams;
  body: DeleteDeckBody;
}) => {
  const [result, error] = await tryError(async () => {
    // Check authentication
    const authUser = await checkAuth(jwt, cookie);

    if (!authUser) {
      throw new UnauthorizedError("Please sign in to continue");
    }

    // Delete deck using DeckStore
    const success = await DeckStore.deleteDeck(params.deckId, body.playerId);

    if (!success) {
      return {
        success: false,
        message: "Deck not found",
      };
    }

    return {
      success: true,
      message: "Deck deleted successfully",
    };
  });

  if (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }

    console.error("Delete deck error:", error);
    return {
      success: false,
      message: error instanceof Error ? error.message : "Failed to delete deck",
    };
  }

  return result;
};

/**
 * Schema for setting active deck
 */

/**
 * Set active deck for player
 */
export const apiSetActiveDeck = async ({
  jwt,
  cookie,
  params,
  body,
}: ElysiaAuthContext & {
  params: SetActiveDeckParams;
  body: SetActiveDeckBody;
}) => {
  const [result, error] = await tryError(async () => {
    // Check authentication
    const authUser = await checkAuth(jwt, cookie);

    if (!authUser) {
      throw new UnauthorizedError("Please sign in to continue");
    }

    // Set active deck using DeckStore
    const success = await DeckStore.setActiveDeck(params.playerId, body.deckId);

    if (!success) {
      return {
        success: false,
        message: "Failed to set active deck",
      };
    }

    return {
      success: true,
      message: body.deckId
        ? "Active deck set successfully"
        : "Active deck cleared",
    };
  });

  if (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }

    console.error("Set active deck error:", error);
    return {
      success: false,
      message:
        error instanceof Error ? error.message : "Failed to set active deck",
    };
  }

  return result;
};

/**
 * Update deck's sort mode
 */
export const apiUpdateDeckSortMode = async ({
  jwt,
  cookie,
  params,
  body,
}: ElysiaAuthContext & {
  params: UpdateDeckSortModeParams;
  body: UpdateDeckSortModeBody;
}) => {
  const [result, error] = await tryError(async () => {
    // Check authentication
    const authUser = await checkAuth(jwt, cookie);

    if (!authUser) {
      throw new UnauthorizedError("Please sign in to continue");
    }

    // Update deck sort mode using DeckStore
    const updatedDeck = await DeckStore.updateDeckSortMode(
      params.deckId,
      body.sortMode,
    );

    return {
      success: true,
      message: "Deck sort mode updated successfully",
      data: updatedDeck,
    };
  });

  if (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }

    console.error("Update deck sort mode error:", error);
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Failed to update deck sort mode",
      data: undefined,
    };
  }

  return result;
};
