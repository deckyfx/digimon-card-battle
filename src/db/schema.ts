import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { relations } from "drizzle-orm";

/**
 * Master cards table - stores all card data from the game
 */
export const masterCards = sqliteTable("master_cards", {
  number: text("number").primaryKey(),
  type: text("type").notNull(), // "digimon" | "option"
  name: text("name").notNull(),
  level: text("level").notNull().default(""),
  specialty: text("specialty").notNull().default(""),
  hp: integer("hp").notNull().default(0),
  dpr: integer("dpr").notNull().default(0), // Digivolve Point Required (cost to digivolve TO this)
  dpb: integer("dpb").notNull().default(0), // Digivolve Point Bonus (bonus gained when added to DP pile)
  cAttack: text("c_attack").notNull().default(""),
  cPow: integer("c_pow").notNull().default(0),
  tAttack: text("t_attack").notNull().default(""),
  tPow: integer("t_pow").notNull().default(0),
  xAttack: text("x_attack").notNull().default(""),
  xPow: integer("x_pow").notNull().default(0),
  xEffect: text("x_effect").notNull().default(""),
  xEffectSpeed: integer("x_effect_speed").notNull().default(0),
  xEffectScript: text("x_effect_script").notNull().default(""), // JavaScript effect script
  xEffectIsJamming: integer("x_effect_is_jamming", { mode: "boolean" }).notNull().default(false),
  xEffectChangesAttack: integer("x_effect_changes_attack", { mode: "boolean" }).notNull().default(false),
  support: text("support").notNull().default(""),
  supportSpeed: integer("support_speed").notNull().default(0),
  supportScript: text("support_script").notNull().default(""), // JavaScript effect script
  supportEffectIsJamming: integer("support_effect_is_jamming", { mode: "boolean" }).notNull().default(false),
  supportEffectChangesAttack: integer("support_effect_changes_attack", { mode: "boolean" }).notNull().default(false),
  isPartner: integer("is_partner", { mode: "boolean" }).notNull().default(false),
  imgSrc: text("img_src").notNull().default(""),
});

/**
 * Players table - stores player account information
 */
export const players = sqliteTable("players", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
  winCount: integer("win_count").notNull().default(0),
  loseCount: integer("lose_count").notNull().default(0),
  activeDeckId: text("active_deck_id"), // null = no active deck
});

/**
 * Player cards table - tracks card ownership and statistics
 */
export const playerCards = sqliteTable("player_cards", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  playerId: text("player_id")
    .notNull()
    .references(() => players.id, { onDelete: "cascade" }),
  cardId: text("card_id").notNull(),
  numOwned: integer("num_owned").notNull().default(1),
  winCount: integer("win_count").notNull().default(0),
  loseCount: integer("lose_count").notNull().default(0),
  acquiredDate: text("acquired_date").notNull(),
  highestHp: integer("highest_hp").notNull().default(0),
  highestC: integer("highest_c").notNull().default(0),
  highestT: integer("highest_t").notNull().default(0),
  highestX: integer("highest_x").notNull().default(0),
});

/**
 * Player decks table - stores deck metadata
 */
export const playerDecks = sqliteTable("player_decks", {
  id: text("id").primaryKey(),
  playerId: text("player_id")
    .notNull()
    .references(() => players.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
  winCount: integer("win_count").notNull().default(0),
  loseCount: integer("lose_count").notNull().default(0),
});

/**
 * Deck cards table - maps cards to decks (allows duplicates via position)
 */
export const deckCards = sqliteTable("deck_cards", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  deckId: text("deck_id")
    .notNull()
    .references(() => playerDecks.id, { onDelete: "cascade" }),
  cardId: text("card_id").notNull(),
  position: integer("position").notNull(),
});

/**
 * Player partners table - stores registered partner Digimon with progression
 */
export const playerPartners = sqliteTable("player_partners", {
  id: text("id").primaryKey(),
  playerId: text("player_id")
    .notNull()
    .references(() => players.id, { onDelete: "cascade" }),
  cardId: text("card_id").notNull(),
  slotIndex: integer("slot_index").notNull(), // 0, 1, or 2
  obtainedAt: text("obtained_at").notNull(),
  updatedAt: text("updated_at").notNull(),
  level: integer("level").notNull().default(1),
  exp: integer("exp").notNull().default(0),
  hp: integer("hp").notNull(),
  dpr: integer("dpr").notNull(), // Digivolve Point Required
  dpb: integer("dpb").notNull(), // Digivolve Point Bonus
  cPow: integer("c_pow").notNull(),
  tPow: integer("t_pow").notNull(),
  xPow: integer("x_pow").notNull(),
  xEffect: text("x_effect").notNull().default(""),
  xEffectSpeed: integer("x_effect_speed").notNull().default(0),
  support: text("support").notNull().default(""),
  supportSpeed: integer("support_speed").notNull().default(0),
  activeArmorId: text("active_armor_id"), // null = base form
});

/**
 * Battle lobbies table - tracks active game lobbies for matchmaking
 */
export const battleLobbies = sqliteTable("battle_lobbies", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  hostPlayerId: text("host_player_id")
    .notNull()
    .references(() => players.id, { onDelete: "cascade" }),
  guestPlayerId: text("guest_player_id")
    .references(() => players.id, { onDelete: "set null" }),
  hostReady: integer("host_ready", { mode: "boolean" }).notNull().default(false),
  guestReady: integer("guest_ready", { mode: "boolean" }).notNull().default(false),
  status: text("status").notNull().default("waiting"), // waiting, ready, in_battle, finished
  battleId: text("battle_id"), // Links to active battle when started
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

/**
 * Battle history table - records completed battles
 */
export const battleHistory = sqliteTable("battle_history", {
  id: text("id").primaryKey(),
  player1Id: text("player1_id")
    .notNull()
    .references(() => players.id),
  player2Id: text("player2_id")
    .notNull()
    .references(() => players.id),
  winnerId: text("winner_id").references(() => players.id),
  player1Score: integer("player1_score").notNull(),
  player2Score: integer("player2_score").notNull(),
  totalRounds: integer("total_rounds").notNull(),
  createdAt: text("created_at").notNull(),
});

// Relations
export const playersRelations = relations(players, ({ many }) => ({
  cards: many(playerCards),
  decks: many(playerDecks),
  partners: many(playerPartners),
  battlesAsPlayer1: many(battleHistory, { relationName: "player1" }),
  battlesAsPlayer2: many(battleHistory, { relationName: "player2" }),
  hostedLobbies: many(battleLobbies, { relationName: "host" }),
  joinedLobbies: many(battleLobbies, { relationName: "guest" }),
}));

export const battleLobbiesRelations = relations(battleLobbies, ({ one }) => ({
  host: one(players, {
    fields: [battleLobbies.hostPlayerId],
    references: [players.id],
    relationName: "host",
  }),
  guest: one(players, {
    fields: [battleLobbies.guestPlayerId],
    references: [players.id],
    relationName: "guest",
  }),
}));

export const playerPartnersRelations = relations(playerPartners, ({ one }) => ({
  player: one(players, {
    fields: [playerPartners.playerId],
    references: [players.id],
  }),
}));

export const playerCardsRelations = relations(playerCards, ({ one }) => ({
  player: one(players, {
    fields: [playerCards.playerId],
    references: [players.id],
  }),
}));

export const playerDecksRelations = relations(playerDecks, ({ one, many }) => ({
  player: one(players, {
    fields: [playerDecks.playerId],
    references: [players.id],
  }),
  cards: many(deckCards),
}));

export const deckCardsRelations = relations(deckCards, ({ one }) => ({
  deck: one(playerDecks, {
    fields: [deckCards.deckId],
    references: [playerDecks.id],
  }),
}));

export const battleHistoryRelations = relations(battleHistory, ({ one }) => ({
  player1: one(players, {
    fields: [battleHistory.player1Id],
    references: [players.id],
    relationName: "player1",
  }),
  player2: one(players, {
    fields: [battleHistory.player2Id],
    references: [players.id],
    relationName: "player2",
  }),
  winner: one(players, {
    fields: [battleHistory.winnerId],
    references: [players.id],
  }),
}));

// Type exports
export type MasterCardRow = typeof masterCards.$inferSelect;
export type NewMasterCard = typeof masterCards.$inferInsert;
export type Player = typeof players.$inferSelect;
export type NewPlayer = typeof players.$inferInsert;
export type PlayerCard = typeof playerCards.$inferSelect;
export type NewPlayerCard = typeof playerCards.$inferInsert;
export type PlayerDeck = typeof playerDecks.$inferSelect;
export type NewPlayerDeck = typeof playerDecks.$inferInsert;
export type DeckCard = typeof deckCards.$inferSelect;
export type NewDeckCard = typeof deckCards.$inferInsert;
export type BattleHistoryRecord = typeof battleHistory.$inferSelect;
export type NewBattleHistory = typeof battleHistory.$inferInsert;
export type PlayerPartnerRow = typeof playerPartners.$inferSelect;
export type NewPlayerPartner = typeof playerPartners.$inferInsert;
export type BattleLobby = typeof battleLobbies.$inferSelect;
export type NewBattleLobby = typeof battleLobbies.$inferInsert;
