import { dbModel } from "@src/db/model";
import { checkAuth } from "@utils/auth-guard";
import { UnauthorizedError } from "@utils/errors";
import type { ElysiaAuthContext } from "@serverTypes/index";
import { t, type Static } from "elysia";
import { MasterCardStore } from "@dbstore/MasterCardStore";

/**
 * Schema for getting all master cards
 */
export const apiGetAllMasterCardsSchema = {
  query: t.Object({
    page: t.Optional(t.Number({ minimum: 1 })),
    limit: t.Optional(t.Number({ minimum: 1, maximum: 100 })),
    specialty: t.Optional(t.String()),
    rank: t.Optional(t.String()),
    optionType: t.Optional(t.String()),
    search: t.Optional(t.String()),
    sortBy: t.Optional(t.String()),
    sortOrder: t.Optional(t.Union([t.Literal("asc"), t.Literal("desc")])),
  }),
  response: {
    200: t.Object({
      success: t.Boolean(),
      message: t.String(),
      data: t.Array(
        t.Object({
          ...dbModel.select.masterCards,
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

type GetMasterCardsQuery = Static<typeof apiGetAllMasterCardsSchema.query>;

/**
 * Get master cards with pagination and filtering
 * Supports filtering by specialty, rank, option type, and search
 */
export const apiGetAllMasterCards = async ({
  jwt,
  cookie,
  query,
}: ElysiaAuthContext & { query: GetMasterCardsQuery }) => {
  try {
    // Check authentication
    const authUser = await checkAuth(jwt, cookie);

    if (!authUser) {
      throw new UnauthorizedError("Please sign in to continue");
    }

    // Search cards using MasterCardStore
    const result = await MasterCardStore.search(query);

    return {
      success: true,
      message: "Master cards retrieved successfully",
      data: result.data,
      pagination: result.pagination,
    };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }

    console.error("Get master cards error:", error);
    return {
      success: false,
      message: "Failed to retrieve master cards",
      data: [],
      pagination: {
        page: 1,
        limit: 50,
        total: 0,
        totalPages: 0,
      },
    };
  }
};
