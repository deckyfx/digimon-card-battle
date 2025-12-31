/**
 * Database seeder script
 * Seeds all data including master cards and optional player data
 * Run: bun src/db/seed.ts [--cards] [--players] [--all]
 */
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { db, masterCards, players, playerCards, playerDecks, deckCards } from "./index";

// Parse command line arguments
const args = process.argv.slice(2);
const shouldSeedCards = args.includes("--cards") || args.includes("--all") || args.length === 0;
const shouldSeedPlayers = args.includes("--players") || args.includes("--all");

/**
 * Parse a CSV line handling quoted fields with commas
 */
function parseCSVLine(line: string): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === "," && !inQuotes) {
      fields.push(current);
      current = "";
    } else {
      current += char;
    }
  }

  fields.push(current);
  return fields;
}

/**
 * Safely parse a string to number
 */
function parseNumber(value: string | undefined): number {
  if (!value || value === "") return 0;
  const num = parseInt(value, 10);
  return isNaN(num) ? 0 : num;
}

/**
 * Seed master cards from CSV
 */
async function seedMasterCards(): Promise<void> {
  console.log("Seeding master cards...");

  const csvPath = new URL("../../assets/cards.csv", import.meta.url).pathname;

  if (!existsSync(csvPath)) {
    console.error(`CSV file not found: ${csvPath}`);
    return;
  }

  const csvContent = readFileSync(csvPath, "utf-8");
  const lines = csvContent.split("\n");

  // Clear existing cards
  const existingCards = await db.select().from(masterCards);
  if (existingCards.length > 0) {
    console.log(`  Clearing ${existingCards.length} existing cards...`);
    await db.delete(masterCards);
  }

  // Insert cards
  let imported = 0;
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i]?.trim();
    if (!line) continue;

    const fields = parseCSVLine(line);

    await db.insert(masterCards).values({
      number: fields[2] ?? "",
      type: (fields[0] ?? "digimon") as "digimon" | "option",
      name: fields[1] ?? "",
      level: fields[3] ?? "",
      specialty: fields[4] ?? "",
      hp: parseNumber(fields[5]),
      dpr: parseNumber(fields[6]),
      dpb: parseNumber(fields[7]),
      cAttack: fields[8] ?? "",
      cPow: parseNumber(fields[9]),
      tAttack: fields[10] ?? "",
      tPow: parseNumber(fields[11]),
      xAttack: fields[12] ?? "",
      xPow: parseNumber(fields[13]),
      xEffect: fields[14] ?? "",
      xEffectSpeed: parseNumber(fields[15]),
      support: fields[16] ?? "",
      supportSpeed: parseNumber(fields[17]),
      isPartner: fields[18] === "true",
      // Use local image path instead of external URL
      imgSrc: `/images/cards/${fields[2]}.png`,
    });

    imported++;
  }

  console.log(`  Seeded ${imported} cards`);
}

/**
 * JSON player data interfaces
 */
interface JsonPlayerCard {
  cardId: string;
  numOwned: number;
  winCount: number;
  loseCount: number;
  acquiredDate: string;
  highestHp: number;
  highestC: number;
  highestT: number;
  highestX: number;
}

interface JsonDeck {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  cards: string[];
}

interface JsonPlayer {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  winCount: number;
  loseCount: number;
  cardBag: JsonPlayerCard[];
  decks: (JsonDeck | null)[];
}

/**
 * Seed players from JSON files
 */
async function seedPlayersData(): Promise<void> {
  console.log("Seeding players...");

  const playersDir = "data/players";

  if (!existsSync(playersDir)) {
    console.log("  No players directory found, skipping");
    return;
  }

  const files = readdirSync(playersDir).filter((f) => f.endsWith(".json"));
  console.log(`  Found ${files.length} player files`);

  for (const file of files) {
    const filePath = `${playersDir}/${file}`;
    const content = readFileSync(filePath, "utf-8");
    const player: JsonPlayer = JSON.parse(content);

    // Check if player already exists
    const existing = await db.query.players.findFirst({
      where: (p, { eq }) => eq(p.id, player.id),
    });

    if (existing) {
      console.log(`  Player ${player.name} already exists, skipping`);
      continue;
    }

    console.log(`  Seeding player: ${player.name}`);

    // Insert player
    await db.insert(players).values({
      id: player.id,
      name: player.name,
      createdAt: player.createdAt,
      updatedAt: player.updatedAt,
      winCount: player.winCount,
      loseCount: player.loseCount,
    });

    // Insert player cards
    for (const card of player.cardBag) {
      await db.insert(playerCards).values({
        playerId: player.id,
        cardId: card.cardId,
        numOwned: card.numOwned,
        winCount: card.winCount,
        loseCount: card.loseCount,
        acquiredDate: card.acquiredDate,
        highestHp: card.highestHp,
        highestC: card.highestC,
        highestT: card.highestT,
        highestX: card.highestX,
      });
    }

    // Insert decks and deck cards (filter out null slots)
    const validDecks = player.decks.filter((d): d is JsonDeck => d !== null);
    for (const deck of validDecks) {
      await db.insert(playerDecks).values({
        id: deck.id,
        playerId: player.id,
        name: deck.name,
        createdAt: deck.createdAt,
        updatedAt: deck.updatedAt,
      });

      // Insert deck cards with position
      for (let i = 0; i < deck.cards.length; i++) {
        const cardId = deck.cards[i];
        if (cardId) {
          await db.insert(deckCards).values({
            deckId: deck.id,
            cardId,
            position: i,
          });
        }
      }
    }
  }

  console.log("  Players seeded");
}

/**
 * Main seeder function
 */
async function seed(): Promise<void> {
  console.log("Starting database seed...\n");

  if (shouldSeedCards) {
    await seedMasterCards();
    console.log();
  }

  if (shouldSeedPlayers) {
    await seedPlayersData();
    console.log();
  }

  console.log("Seed completed!");
}

seed().catch(console.error);
