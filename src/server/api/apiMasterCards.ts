import { dbModel } from "@db/model";
import { checkAuth } from "@utils/auth-guard";
import { UnauthorizedError } from "@utils/errors";
import type { ElysiaAuthContext } from "@serverTypes/index";
import { t, type Static } from "elysia";
import { MasterCardStore } from "@dbstore/MasterCardStore";
import { tryError } from "@utils/tryError";
import {
  SortDirection,
  CardSortBy,
  FilterCardSpecialty,
  FilterCardLevel,
} from "@src/types";

/**
 * Schema for getting all master cards
 */
export const apiGetAllMasterCardsSchema = {
  query: t.Object({
    page: t.Optional(t.Number({ minimum: 1 })),
    limit: t.Optional(t.Number({ minimum: 1, maximum: 100 })),
    specialty: t.Optional(
      t.Union([
        t.Literal(FilterCardSpecialty.All),
        t.Literal(FilterCardSpecialty.Fire),
        t.Literal(FilterCardSpecialty.Ice),
        t.Literal(FilterCardSpecialty.Nature),
        t.Literal(FilterCardSpecialty.Darkness),
        t.Literal(FilterCardSpecialty.Rare),
      ]),
    ),
    rank: t.Optional(
      t.Union([
        t.Literal(FilterCardLevel.All),
        t.Literal(FilterCardLevel.Partner),
        t.Literal(FilterCardLevel.R),
        t.Literal(FilterCardLevel.C),
        t.Literal(FilterCardLevel.U),
        t.Literal(FilterCardLevel.A),
      ]),
    ),
    optionType: t.Optional(t.String()),
    search: t.Optional(t.String()),
    sortBy: t.Optional(
      t.Union([
        t.Literal(CardSortBy.Number),
        t.Literal(CardSortBy.Name),
        t.Literal(CardSortBy.Type),
        t.Literal(CardSortBy.Specialty),
        t.Literal(CardSortBy.Level),
        t.Literal(CardSortBy.Hp),
        t.Literal(CardSortBy.Dpr),
      ]),
    ),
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
  const [result, error] = await tryError(async () => {
    // Check authentication
    const authUser = await checkAuth(jwt, cookie);

    if (!authUser) {
      throw new UnauthorizedError("Please sign in to continue");
    }

    // Search cards using MasterCardStore
    const searchResult = await MasterCardStore.search(query);

    return {
      success: true,
      message: "Master cards retrieved successfully",
      data: searchResult.data,
      pagination: searchResult.pagination,
    };
  });

  if (error) {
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

  return result;
};
