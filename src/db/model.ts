import {
  users,
  masterCards,
  players,
  playerCards,
  playerPartners,
  playerDecks,
  deckCards,
} from "./schema";
import { spreads } from "./utils";

/**
 * Singleton database model
 * Provides type-safe insert and select schemas for all tables
 *
 * Usage:
 * - Insert schema: dbModel.insert.users
 * - Select schema: dbModel.select.users
 *
 * Access from anywhere: import { dbModel } from "@src/db/model"
 */
export const dbModel = {
  insert: spreads(
    {
      users,
      masterCards,
      players,
      playerCards,
      playerPartners,
      playerDecks,
      deckCards,
    },
    "insert",
  ),
  select: spreads(
    {
      users,
      masterCards,
      players,
      playerCards,
      playerPartners,
      playerDecks,
      deckCards,
    },
    "select",
  ),
} as const;
