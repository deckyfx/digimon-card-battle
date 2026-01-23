import { db, users, players, playerCards, masterCards } from "./index";
import { nanoid } from "nanoid";
import { tryError } from "@utils/tryError";

/**
 * Seed database with test users and players
 */
async function seed() {
  console.log("🌱 Seeding database...");

  const [, error] = await tryError(async () => {
    // Clear existing data (cascade will delete related players)
    console.log("🗑️  Clearing existing data...");
    await db.delete(users);

    // Hash passwords using Bun's built-in password hashing
    const testPassword = await Bun.password.hash("password123", {
      algorithm: "bcrypt",
      cost: 10,
    });

    // Insert test users
    const insertedUsers = await db
      .insert(users)
      .values([
        {
          username: "admin",
          password: testPassword,
          isAdmin: true,
        },
        {
          username: "testuser",
          password: testPassword,
          isAdmin: false,
        },
      ])
      .returning();

    console.log("✅ Created test users:");
    insertedUsers.forEach((user) => {
      console.log(`  - ${user.username} (ID: ${user.id})`);
    });

    // Insert corresponding players
    const insertedPlayers = await db
      .insert(players)
      .values(
        insertedUsers.map((user) => ({
          id: nanoid(),
          userId: user.id,
          name: user.username,
          displayName: user.username, // Default to username, can be changed later
        })),
      )
      .returning();

    console.log("\n✅ Created players:");
    insertedPlayers.forEach((player) => {
      console.log(
        `  - ${player.name} (Player ID: ${player.id}, User ID: ${player.userId})`,
      );
    });

    // Give each player some starter cards
    console.log("\n🎴 Adding starter cards to players...");

    // Get some basic cards for starters (first 10 cards)
    const starterCards = await db.select().from(masterCards).limit(10);

    if (starterCards.length > 0) {
      for (const player of insertedPlayers) {
        const playerCardEntries = starterCards.map((card) => ({
          playerId: player.id,
          cardId: card.number,
          numOwned: 3, // Give 3 copies of each starter card
        }));

        await db.insert(playerCards).values(playerCardEntries);
        console.log(
          `  - Gave ${player.name} ${starterCards.length} starter cards (3 copies each)`,
        );
      }
    }

    console.log("\n📝 Test credentials:");
    console.log("  Username: admin or testuser");
    console.log("  Password: password123");
    console.log("\n✨ Database seeded successfully!");
  });

  if (error) {
    console.error("❌ Error seeding database:", error);
    process.exit(1);
  }
}

seed();
