import { checkAuth } from "@utils/auth-guard";
import { UnauthorizedError } from "@utils/errors";
import type { ElysiaAuthContext } from "@serverTypes/index";
import { t, type Static } from "elysia";
import { PlayerCardStore, type PaginatedPlayerCards } from "@dbstore/PlayerCardStore";
import { dbModel } from "@db/model";
import { tryError } from "@utils/tryError";
import { SortDirection, CardSortBy } from "@src/types";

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
  const [result, error] = await tryError(async () => {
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
  });

  if (error) {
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

  return result;
};

/**
 * Schema for getting paginated player's card inventory
 */
export const apiGetPlayerCardsPaginatedSchema = {
  params: t.Object({
    playerId: t.String(),
  }),
  query: t.Object({
    page: t.Optional(t.Number({ minimum: 1 })),
    limit: t.Optional(t.Number({ minimum: 1, maximum: 100 })),
    search: t.Optional(t.String()),
    specialty: t.Optional(t.String()),
    type: t.Optional(t.String()),
    optionType: t.Optional(t.String()),
    sortBy: t.Optional(t.Union([
      t.Literal(CardSortBy.Number),
      t.Literal(CardSortBy.Name),
      t.Literal(CardSortBy.Type),
      t.Literal(CardSortBy.Specialty),
      t.Literal(CardSortBy.Level),
      t.Literal(CardSortBy.Hp),
      t.Literal(CardSortBy.Dpr),
    ])),
    sortOrder: t.Optional(
      t.Union([t.Literal(SortDirection.Asc), t.Literal(SortDirection.Desc)]),
    ),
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
      pagination: t.Object({
        page: t.Number(),
        limit: t.Number(),
        total: t.Number(),
        totalPages: t.Number(),
      }),
    }),
  },
};

type GetPlayerCardsPaginatedParams = Static<typeof apiGetPlayerCardsPaginatedSchema.params>;
type GetPlayerCardsPaginatedQuery = Static<typeof apiGetPlayerCardsPaginatedSchema.query>;

/**
 * Get player's card inventory with pagination, search, filter, and ordering
 * Supports searching by card name, filtering by specialty/type, and sorting
 */
export const apiGetPlayerCardsPaginated = async ({
  jwt,
  cookie,
  params,
  query,
}: ElysiaAuthContext & {
  params: GetPlayerCardsPaginatedParams;
  query: GetPlayerCardsPaginatedQuery;
}) => {
  const [result, error] = await tryError(async () => {
    // Check authentication
    const authUser = await checkAuth(jwt, cookie);

    if (!authUser) {
      throw new UnauthorizedError("Please sign in to continue");
    }

    // Get paginated player cards
    const paginatedResult = await PlayerCardStore.getPlayerCardsPaginated(params.playerId, {
      page: query.page,
      limit: query.limit,
      search: query.search,
      specialty: query.specialty,
      type: query.type,
      optionType: query.optionType,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    });

    return {
      success: true,
      message: "Player cards retrieved successfully",
      data: paginatedResult.data,
      pagination: paginatedResult.pagination,
    };
  });

  if (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }

    console.error("Get player cards paginated error:", error);
    return {
      success: false,
      message: "Failed to retrieve player cards",
      data: [],
      pagination: {
        page: 1,
        limit: 12,
        total: 0,
        totalPages: 0,
      },
    };
  }

  return result;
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
  const [result, error] = await tryError(async () => {
    // Check authentication
    const authUser = await checkAuth(jwt, cookie);

    if (!authUser) {
      throw new UnauthorizedError("Please sign in to continue");
    }

    // Remove card using PlayerCardStore
    const removeResult = await PlayerCardStore.removeCard(
      params.playerId,
      params.cardId,
      body.quantity || 1,
    );

    return removeResult;
  });

  if (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }

    console.error("Remove player card error:", error);
    return {
      success: false,
      message: "Failed to remove card",
    };
  }

  return result;
};
