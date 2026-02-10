import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { sql, relations } from "drizzle-orm";
import { SortDeckBy, CardType, CardLevel, CardSpecialty } from "@src/types";

/**
 * Users table
 * Stores user authentication data
 */
export const users = sqliteTable("users", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  username: text("username").notNull().unique(),
  password: text("password").notNull(), // Hashed password
  isAdmin: integer("is_admin", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
});

/**
 * Master cards table
 * Reference to all available cards in the game
 * NOTE: This table is populated via migration (db:migrate-master-cards)
 */
export const masterCards = sqliteTable("master_cards", {
  number: text("number").primaryKey(),
  type: text("type", {
    enum: [CardType.Digimon, CardType.Option],
  }).notNull(),
  name: text("name").notNull(),
  level: text("level", {
    enum: [CardLevel.R, CardLevel.C, CardLevel.U, CardLevel.A, CardLevel.None],
  }).notNull().default(CardLevel.None),
  specialty: text("specialty", {
    enum: [CardSpecialty.Fire, CardSpecialty.Ice, CardSpecialty.Nature, CardSpecialty.Darkness, CardSpecialty.Rare, CardSpecialty.None],
  }).notNull().default(CardSpecialty.None),
  hp: integer("hp").notNull().default(0),
  dpr: integer("dpr").notNull().default(0), // Digivolve Point Required
  dpb: integer("dpb").notNull().default(0), // Digivolve Point Bonus
  cAttack: text("c_attack").notNull().default(""),
  cPow: integer("c_pow").notNull().default(0),
  tAttack: text("t_attack").notNull().default(""),
  tPow: integer("t_pow").notNull().default(0),
  xAttack: text("x_attack").notNull().default(""),
  xPow: integer("x_pow").notNull().default(0),
  xEffect: text("x_effect").notNull().default(""),
  xEffectSpeed: integer("x_effect_speed").notNull().default(0),
  xEffectScript: text("x_effect_script").notNull().default(""),
  xEffectIsJamming: integer("x_effect_is_jamming", { mode: "boolean" }).notNull().default(false),
  xEffectChangesAttack: integer("x_effect_changes_attack", { mode: "boolean" }).notNull().default(false),
  support: text("support").notNull().default(""),
  supportSpeed: integer("support_speed").notNull().default(0),
  supportScript: text("support_script").notNull().default(""),
  supportEffectIsJamming: integer("support_effect_is_jamming", { mode: "boolean" }).notNull().default(false),
  supportEffectChangesAttack: integer("support_effect_changes_attack", { mode: "boolean" }).notNull().default(false),
  isPartner: integer("is_partner", { mode: "boolean" }).notNull().default(false),
  imgSrc: text("img_src").notNull().default(""),
});

/**
 * Players table
 * Stores player game data (one player per user)
 */
export const players = sqliteTable("players", {
  id: text("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  displayName: text("display_name").notNull(), // Customizable display name
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
  winCount: integer("win_count").notNull().default(0),
  loseCount: integer("lose_count").notNull().default(0),
  activeDeckId: text("active_deck_id"), // null = no active deck
  isBanned: integer("is_banned", { mode: "boolean" }).notNull().default(false),
  bannedDate: integer("banned_date", { mode: "timestamp" }), // null = not banned
  bannedReason: text("banned_reason"), // null = not banned
  bannedUntil: integer("banned_until", { mode: "timestamp" }), // null = permanent ban or not banned
});

/**
 * Player cards table
 * Tracks card ownership and statistics per player (card bag/collection)
 */
export const playerCards = sqliteTable("player_cards", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  playerId: text("player_id")
    .notNull()
    .references(() => players.id, { onDelete: "cascade" }),
  cardId: text("card_id")
    .notNull()
    .references(() => masterCards.number, { onDelete: "cascade" }),
  numOwned: integer("num_owned").notNull().default(1),
  winCount: integer("win_count").notNull().default(0),
  loseCount: integer("lose_count").notNull().default(0),
  acquiredDate: integer("acquired_date", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
  highestHp: integer("highest_hp").notNull().default(0),
  highestC: integer("highest_c").notNull().default(0),
  highestT: integer("highest_t").notNull().default(0),
  highestX: integer("highest_x").notNull().default(0),
});

/**
 * Player partners table
 * Each player can have up to 3 partners (slot_index 0-2)
 * Partners can armor digivolve into available armor forms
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

  // Progression
  level: integer("level").notNull().default(1),
  exp: integer("exp").notNull().default(0),
  nextLevel: integer("next_level").notNull().default(100),

  // Stat Corrections (added to base card or armor card stats)
  hpCorrection: integer("hp_correction").notNull().default(0),
  circlePowerCorrection: integer("circle_power_correction").notNull().default(0),
  trianglePowerCorrection: integer("triangle_power_correction").notNull().default(0),
  crossPowerCorrection: integer("cross_power_correction").notNull().default(0),
  dpBonusCorrection: integer("dp_bonus_correction").notNull().default(0),

  // Effect Overrides (complete replacement, includes speed)
  crossEffectOverride: text("cross_effect_override"),
  crossEffectSpeedOverride: integer("cross_effect_speed_override"),
  supportEffectOverride: text("support_effect_override"),
  supportEffectSpeedOverride: integer("support_effect_speed_override"),

  // Armor System (unlocked armors)
  armor1: text("armor_1"),
  armor2: text("armor_2"),
  armor3: text("armor_3"),
  activeArmor: text("active_armor"), // currently equipped armor card ID

  // Parts System
  part1: text("part_1"),
  part2: text("part_2"),
  part3: text("part_3"),
});

/**
 * Player decks table
 * Each player can have up to 3 decks, must contain exactly 30 cards when complete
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
  sortMode: text("sort_mode", {
    enum: [SortDeckBy.Id, SortDeckBy.Rank, SortDeckBy.Specialty, SortDeckBy.Type],
  })
    .notNull()
    .default(SortDeckBy.Id),
});

/**
 * Deck cards table
 * Join table between decks and cards with position ordering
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
 * Battle rooms table
 * Tracks battle room creation, participants, and state
 * Allows admin to create mock battles and players to join via room ID
 *
 * Convention: player1 = challenger (initiator), player2 = challenged (acceptor)
 * Ready state is NOT persisted - tracked in memory via WebSocket/BattleManager
 */
export const battleRooms = sqliteTable("battle_rooms", {
  id: text("id").primaryKey(), // nanoid
  player1Id: text("player1_id")
    .notNull()
    .references(() => players.id, { onDelete: "cascade" }),
  player2Id: text("player2_id")
    .notNull()
    .references(() => players.id, { onDelete: "cascade" }),
  status: text("status").notNull().default("waiting"), // "waiting" | "in_progress" | "completed" | "cancelled"
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
  startedAt: integer("started_at", { mode: "timestamp" }), // When both players connected
  endedAt: integer("ended_at", { mode: "timestamp" }), // When battle finished
  winnerId: text("winner_id").references(() => players.id), // null = no winner yet or draw
});

// Relations
export const usersRelations = relations(users, ({ one }) => ({
  player: one(players, {
    fields: [users.id],
    references: [players.userId],
  }),
}));

export const playersRelations = relations(players, ({ one, many }) => ({
  user: one(users, {
    fields: [players.userId],
    references: [users.id],
  }),
  cards: many(playerCards),
  decks: many(playerDecks),
  partners: many(playerPartners),
}));

export const playerCardsRelations = relations(playerCards, ({ one }) => ({
  player: one(players, {
    fields: [playerCards.playerId],
    references: [players.id],
  }),
  card: one(masterCards, {
    fields: [playerCards.cardId],
    references: [masterCards.number],
  }),
}));

export const playerPartnersRelations = relations(playerPartners, ({ one }) => ({
  player: one(players, {
    fields: [playerPartners.playerId],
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

export const battleRoomsRelations = relations(battleRooms, ({ one }) => ({
  player1: one(players, {
    fields: [battleRooms.player1Id],
    references: [players.id],
  }),
  player2: one(players, {
    fields: [battleRooms.player2Id],
    references: [players.id],
  }),
  winner: one(players, {
    fields: [battleRooms.winnerId],
    references: [players.id],
  }),
}));

// Type exports
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Player = typeof players.$inferSelect;
export type NewPlayer = typeof players.$inferInsert;
export type MasterCard = typeof masterCards.$inferSelect;
export type NewMasterCard = typeof masterCards.$inferInsert;
export type PlayerCard = typeof playerCards.$inferSelect;
export type NewPlayerCard = typeof playerCards.$inferInsert;
export type PlayerPartner = typeof playerPartners.$inferSelect;
export type NewPlayerPartner = typeof playerPartners.$inferInsert;
export type PlayerDeck = typeof playerDecks.$inferSelect;
export type NewPlayerDeck = typeof playerDecks.$inferInsert;
export type DeckCard = typeof deckCards.$inferSelect;
export type NewDeckCard = typeof deckCards.$inferInsert;
export type BattleRoom = typeof battleRooms.$inferSelect;
export type NewBattleRoom = typeof battleRooms.$inferInsert;
