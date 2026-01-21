import { db, masterCards } from "@src/db";
import { dbModel } from "@src/db/model";
import { checkAuth } from "@utils/auth-guard";
import { UnauthorizedError } from "@utils/errors";
import type { ElysiaAuthContext } from "@serverTypes/index";
import { t, type Static } from "elysia";
import { asc, desc, eq, and, like, sql, count } from "drizzle-orm";
import type { SQL } from "drizzle-orm";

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

    // Parse pagination parameters
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 50));
    const offset = (page - 1) * limit;

    // Build filter conditions
    const conditions = [];

    // Search filter (by name)
    if (query.search) {
      conditions.push(sql`LOWER(${masterCards.name}) LIKE LOWER(${`%${query.search}%`})`);
    }

    // Specialty filter (for digimon cards)
    if (query.specialty && query.specialty !== "all") {
      conditions.push(
        and(
          eq(masterCards.type, "digimon"),
          sql`LOWER(${masterCards.specialty}) = LOWER(${query.specialty})`,
        ),
      );
    }

    // Rank filter (for digimon cards)
    if (query.rank && query.rank !== "all") {
      if (query.rank === "partner") {
        conditions.push(
          and(eq(masterCards.type, "digimon"), eq(masterCards.isPartner, true)),
        );
      } else {
        conditions.push(
          and(
            eq(masterCards.type, "digimon"),
            sql`UPPER(${masterCards.level}) = UPPER(${query.rank})`,
          ),
        );
      }
    }

    // Option type filter
    if (query.optionType && query.optionType !== "all") {
      if (query.optionType === "digivolve") {
        conditions.push(
          and(
            eq(masterCards.type, "option"),
            like(masterCards.name, "%digivolve%"),
          ),
        );
      } else if (query.optionType === "regular") {
        conditions.push(
          and(
            eq(masterCards.type, "option"),
            sql`${masterCards.name} NOT LIKE '%digivolve%'`,
          ),
        );
      }
    }

    // Combine all conditions
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // Build sort order
    const sortOrder = query.sortOrder === "desc" ? desc : asc;
    let orderByClause: SQL;

    switch (query.sortBy) {
      case "name":
        orderByClause = sortOrder(masterCards.name);
        break;
      case "type":
        orderByClause = sortOrder(masterCards.type);
        break;
      case "level":
        orderByClause = sortOrder(masterCards.level);
        break;
      case "specialty":
        orderByClause = sortOrder(masterCards.specialty);
        break;
      case "hp":
        orderByClause = sortOrder(masterCards.hp);
        break;
      case "dpr":
        orderByClause = sortOrder(masterCards.dpr);
        break;
      case "number":
      default:
        orderByClause = sortOrder(masterCards.number);
        break;
    }

    // Get total count
    const countResult = await db
      .select({ total: count() })
      .from(masterCards)
      .where(whereClause);

    const total = countResult[0]?.total ?? 0;

    // Get paginated cards
    const cards = await db
      .select()
      .from(masterCards)
      .where(whereClause)
      .orderBy(orderByClause)
      .limit(limit)
      .offset(offset);

    return {
      success: true,
      message: "Master cards retrieved successfully",
      data: cards,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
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
