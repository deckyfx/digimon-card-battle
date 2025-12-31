# Database Migration Files

This directory contains database migration and setup scripts for the Digimon Card Battle game.

## Current Migration System

### Primary Migration (SQL-based)

**`migrate-master-cards-final.ts`** - The main migration file
- Contains all 301 master cards with complete data
- Includes card stats, attacks, effects, and JavaScript effect scripts
- Auto-generated from database on 2025-12-31
- Run with: `bun run db:migrate-master-cards`

**`export-master-cards.ts`** - Export utility
- Exports current database state to a new migration file
- Useful when card data is updated and needs to be re-exported
- Run with: `bun run db:export-master-cards`

### Schema Management

**`schema.ts`** - Drizzle ORM schema definition
- Defines all database tables and relationships
- Source of truth for database structure
- Use `bun run db:generate` to create migrations from schema changes
- Use `bun run db:push` to apply schema to database

**`seed.ts`** - Initial data seeding
- Creates test players and game data
- Run after migrating master cards
- Run with: `bun run db:seed`

## Core Database Files

**Migration Files:**
- `migrate-master-cards-final.ts` - Main migration (301 cards, ~218 KB)
- `export-master-cards.ts` - Export utility for creating new migrations

**Schema and Setup:**
- `schema.ts` - Drizzle ORM schema definition
- `seed.ts` - Initial data seeding
- `index.ts` - Database connection utilities

All legacy migration files (JSON, CSV-based, button symbols, effect normalization) have been removed. The new SQL-based migration is the single source of truth for card data.

## Fresh Database Setup

To set up a fresh database from scratch:

```bash
# 1. Create/update schema
bun run db:push

# 2. Load all 301 cards with effects
bun run db:migrate-master-cards

# 3. Seed initial player/game data
bun run db:seed
```

## Updating Card Data

If you need to update card data and create a new migration:

```bash
# 1. Make changes to the database (manually or via scripts)

# 2. Export to new migration file
bun run db:export-master-cards

# 3. The new migration file is created at src/db/migrate-master-cards-final.ts
```

## File Sizes

- `migrate-master-cards-final.ts`: ~218 KB (301 cards with all data)
- `migrate-effects.ts` (legacy): ~121 KB (effect scripts only)
- `export-master-cards.ts`: ~5 KB (export utility)

## Notes

- All migration files use Bun's native SQLite support
- Transactions are used for better performance
- Card data includes JavaScript effect scripts for dynamic gameplay
- Effect categorization flags enable proper execution ordering
