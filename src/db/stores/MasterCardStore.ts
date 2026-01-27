import { db } from "@db/index";
import { masterCards } from "@db/schema";
import { asc, desc, eq, and, like, sql, count } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import type { MasterCard } from "@db/schema";
import { getCardImageUrl } from "@utils/card-image";
import {
  SortDirection,
  type SortDirection as SortDirectionType,
} from "@src/types";

/**
 * MasterCard with computed image URL
 */
export type MasterCardWithImage = MasterCard & { imgSrc: string };

/**
 * Search parameters for master cards
 */
export interface MasterCardSearchParams {
  page?: number;
  limit?: number;
  search?: string;
  specialty?: string;
  rank?: string;
  optionType?: string;
  sortBy?: string;
  sortOrder?: SortDirectionType;
}

/**
 * Search result with pagination metadata
 */
export interface MasterCardSearchResult {
  data: MasterCardWithImage[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

/**
 * MasterCardStore
 * Handles all master card query operations with pagination and filtering
 */
export class MasterCardStore {
  /**
   * Search master cards with pagination, filtering, and sorting
   *
   * @param params - Search parameters
   * @returns Paginated search results
   */
  static async search(
    params: MasterCardSearchParams,
  ): Promise<MasterCardSearchResult> {
    // Parse pagination parameters
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(1000, Math.max(1, params.limit || 50));
    const offset = (page - 1) * limit;

    // Build filter conditions
    const conditions = [];

    // Search filter (by name)
    if (params.search) {
      conditions.push(
        sql`LOWER(${masterCards.name}) LIKE LOWER(${`%${params.search}%`})`,
      );
    }

    // Specialty filter (for digimon cards)
    if (params.specialty && params.specialty !== "all") {
      conditions.push(
        and(
          eq(masterCards.type, "digimon"),
          sql`LOWER(${masterCards.specialty}) = LOWER(${params.specialty})`,
        ),
      );
    }

    // Rank filter (for digimon cards)
    if (params.rank && params.rank !== "all") {
      if (params.rank === "partner") {
        conditions.push(
          and(eq(masterCards.type, "digimon"), eq(masterCards.isPartner, true)),
        );
      } else {
        conditions.push(
          and(
            eq(masterCards.type, "digimon"),
            sql`UPPER(${masterCards.level}) = UPPER(${params.rank})`,
          ),
        );
      }
    }

    // Option type filter
    if (params.optionType && params.optionType !== "all") {
      if (params.optionType === "digivolve") {
        conditions.push(
          and(
            eq(masterCards.type, "option"),
            like(masterCards.name, "%digivolve%"),
          ),
        );
      } else if (params.optionType === "regular") {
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
    const sortOrder = params.sortOrder === SortDirection.Desc ? desc : asc;
    let orderByClause: SQL;

    switch (params.sortBy) {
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

    // Add imgSrc to each card
    const cardsWithImages = cards.map(card => ({
      ...card,
      imgSrc: getCardImageUrl(card.number)
    }));

    return {
      data: cardsWithImages,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Find card by number (ID)
   *
   * @param cardNumber - Card number
   * @returns Master card or null if not found
   */
  static async findByNumber(cardNumber: string): Promise<MasterCardWithImage | null> {
    const result = await db
      .select()
      .from(masterCards)
      .where(eq(masterCards.number, cardNumber))
      .limit(1);

    if (!result[0]) return null;

    return {
      ...result[0],
      imgSrc: getCardImageUrl(result[0].number)
    };
  }
}
