import { db, users } from "./index";

/**
 * Seed database with test users
 */
async function seed() {
  console.log("🌱 Seeding database...");

  try {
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
        },
        {
          username: "testuser",
          password: testPassword,
        },
      ])
      .returning();

    console.log("✅ Created test users:");
    insertedUsers.forEach((user) => {
      console.log(`  - ${user.username} (ID: ${user.id})`);
    });

    console.log("\n📝 Test credentials:");
    console.log("  Username: admin or testuser");
    console.log("  Password: password123");
    console.log("\n✨ Database seeded successfully!");
  } catch (error) {
    console.error("❌ Error seeding database:", error);
    process.exit(1);
  }
}

seed();
