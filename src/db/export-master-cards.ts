#!/usr/bin/env bun
/**
 * Export master_cards table to SQL migration file
 * Creates a standalone migration script that can be used instead of CSV imports
 */

import { Database } from "bun:sqlite";

const db = new Database("data/digimon.db");

console.log("\n" + "=".repeat(80));
console.log("EXPORTING MASTER CARDS TO SQL");
console.log("=".repeat(80) + "\n");

// Fetch all cards from master_cards table
const cards = db
  .query(`SELECT * FROM master_cards ORDER BY number`)
  .all() as any[];

console.log(`Found ${cards.length} cards in database\n`);

// Generate SQL INSERT statements
const sqlStatements: string[] = [];

// Add header comment
sqlStatements.push(`/**
 * Master Cards Migration
 * Auto-generated from database on ${new Date().toISOString()}
 * Total cards: ${cards.length}
 */

import { Database } from "bun:sqlite";

const db = new Database("data/digimon.db");

console.log("\\n" + "=".repeat(80));
console.log("MIGRATING MASTER CARDS DATA");
console.log("=".repeat(80) + "\\n");

// Clear existing data
db.exec("DELETE FROM master_cards;");
console.log("Cleared existing master_cards data\\n");

// Begin transaction for better performance
db.exec("BEGIN TRANSACTION;");

console.log("Inserting ${cards.length} cards...");

const insertStmt = db.prepare(\`
  INSERT INTO master_cards (
    number, type, name, level, specialty,
    hp, dpr, dpb,
    c_attack, c_pow,
    t_attack, t_pow,
    x_attack, x_pow, x_effect, x_effect_speed, x_effect_script,
    x_effect_is_jamming, x_effect_changes_attack,
    support, support_speed, support_script,
    support_effect_is_jamming, support_effect_changes_attack,
    is_partner, img_src
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
\`);

const cards = [`);

// Generate card data array
for (let i = 0; i < cards.length; i++) {
  const card = cards[i];

  // Escape single quotes in strings
  const escapeSql = (val: any): string => {
    if (val === null || val === undefined) return "null";
    if (typeof val === "string") {
      return `"${val.replace(/"/g, '\\"').replace(/\n/g, "\\n")}"`;
    }
    if (typeof val === "boolean") return val ? "1" : "0";
    return String(val);
  };

  const cardData = `  {
    number: ${escapeSql(card.number)},
    type: ${escapeSql(card.type)},
    name: ${escapeSql(card.name)},
    level: ${escapeSql(card.level)},
    specialty: ${escapeSql(card.specialty)},
    hp: ${card.hp || 0},
    dpr: ${card.dpr || 0},
    dpb: ${card.dpb || 0},
    c_attack: ${escapeSql(card.c_attack)},
    c_pow: ${card.c_pow || 0},
    t_attack: ${escapeSql(card.t_attack)},
    t_pow: ${card.t_pow || 0},
    x_attack: ${escapeSql(card.x_attack)},
    x_pow: ${card.x_pow || 0},
    x_effect: ${escapeSql(card.x_effect)},
    x_effect_speed: ${card.x_effect_speed || 0},
    x_effect_script: ${escapeSql(card.x_effect_script)},
    x_effect_is_jamming: ${card.x_effect_is_jamming ? 1 : 0},
    x_effect_changes_attack: ${card.x_effect_changes_attack ? 1 : 0},
    support: ${escapeSql(card.support)},
    support_speed: ${card.support_speed || 0},
    support_script: ${escapeSql(card.support_script)},
    support_effect_is_jamming: ${card.support_effect_is_jamming ? 1 : 0},
    support_effect_changes_attack: ${card.support_effect_changes_attack ? 1 : 0},
    is_partner: ${card.is_partner ? 1 : 0},
    img_src: ${escapeSql(card.img_src)}
  }${i < cards.length - 1 ? "," : ""}`;

  sqlStatements.push(cardData);
}

// Add footer
sqlStatements.push(`];

// Insert all cards
for (const card of cards) {
  insertStmt.run(
    card.number, card.type, card.name, card.level, card.specialty,
    card.hp, card.dpr, card.dpb,
    card.c_attack, card.c_pow,
    card.t_attack, card.t_pow,
    card.x_attack, card.x_pow, card.x_effect, card.x_effect_speed, card.x_effect_script,
    card.x_effect_is_jamming, card.x_effect_changes_attack,
    card.support, card.support_speed, card.support_script,
    card.support_effect_is_jamming, card.support_effect_changes_attack,
    card.is_partner, card.img_src
  );
}

// Commit transaction
db.exec("COMMIT;");

console.log(\`✓ Successfully inserted \${cards.length} cards\\n\`);

// Verify
const count = db.query("SELECT COUNT(*) as count FROM master_cards").get() as { count: number };
console.log(\`Verification: \${count.count} cards in database\`);
console.log("=".repeat(80) + "\\n");

db.close();
`);

// Write to file
const outputPath = "src/db/migrate-master-cards-final.ts";
await Bun.write(outputPath, sqlStatements.join("\n"));

console.log(`✓ Exported to ${outputPath}`);
console.log(`  File size: ${(await Bun.file(outputPath).size / 1024).toFixed(2)} KB`);
console.log("=".repeat(80) + "\n");

db.close();
