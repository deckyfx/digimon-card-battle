
Default to using Bun instead of Node.js.

For more information, read the Bun API docs in `node_modules/bun-types/docs/**.mdx`.

## Development Instructions

- **NEVER run the server** - The user will run the server manually using `bun run dev`
- **ALWAYS run `bunx tsc --noEmit`** after making code changes to ensure no TypeScript errors
- **NEVER cast to `any` or `unknown`** - Use proper TypeScript types for all variables and function parameters
- **ALWAYS use EdenTreaty for all API access** - Use the `Eden` client from `@react-app/lib/api` for type-safe API calls, never use `fetch` directly
- **ALWAYS use `dbModel` for API schemas** - Import `dbModel` from `@src/db/model` and use `dbModel.select.tableName` or `dbModel.insert.tableName` to spread database schema types into TypeBox schemas. NEVER use `t.Any()` for database types.
- **ALWAYS infer query types from schema** - Use `Static<typeof schemaName.query>` from Elysia to infer TypeScript types from TypeBox schemas instead of manually defining interfaces.

## Card Display Logic

The `CardImage` component (`src/server/public/app/components/CardImage.tsx`) handles card image rendering with badges and icons. This logic is based on `legacy/src/webgl/objects/Card.ts`.

### Badge Logic (Top-Left Corner)
- **Option cards**: No badge displayed
- **Partner cards**: Display "Rp" badge (`/assets/images/icons/badge-rp.svg`)
- **Regular Digimon cards**: Display level-based badge (R, C, U, A) from `/assets/images/icons/badge-{level}.svg`

### Icon Logic (Top-Right Corner)
- **Digivolve options**: Display digivolve icon (`/assets/images/icons/icon-digivolve.svg`)
  - Detected by: `card.type === "option"` AND `card.name` contains "digivolve"
- **Regular options**: Display option icon (`/assets/images/icons/icon-option.svg`)
- **Digimon cards**: Display specialty icon based on `card.specialty`:
  - Fire → `/assets/images/icons/icon-fire.svg`
  - Ice → `/assets/images/icons/icon-ice.svg`
  - Nature → `/assets/images/icons/icon-nature.svg`
  - Dark/Darkness → `/assets/images/icons/icon-darkness.svg`
  - Rare → `/assets/images/icons/icon-rare.svg`

### Available Icon Assets
Located in `/src/server/public/assets/images/icons/`:
- Badges: `badge-r.svg`, `badge-c.svg`, `badge-u.svg`, `badge-a.svg`, `badge-rp.svg`
- Icons: `icon-fire.svg`, `icon-ice.svg`, `icon-nature.svg`, `icon-darkness.svg`, `icon-rare.svg`, `icon-digivolve.svg`, `icon-option.svg`
- Selection badges: `badge-select-ok.svg`, `badge-select-half.svg`, `badge-select-quarter.svg`

## Server-Side Pagination and Filtering

The Card Database page (`CardDatabase.tsx`) uses server-side pagination and filtering via the `/api/master-cards` endpoint.

### API Query Parameters
- `page` (number, optional): Page number (default: 1)
- `limit` (number, optional): Items per page (default: 50, max: 100)
- `search` (string, optional): Search by card name
- `specialty` (string, optional): Filter by specialty (fire, ice, nature, dark, rare)
- `rank` (string, optional): Filter by rank (R, C, U, A, partner)
- `optionType` (string, optional): Filter option cards (regular, digivolve)
- `sortBy` (string, optional): Sort column (number, name, type, level, specialty, hp, dpr)
- `sortOrder` ("asc" | "desc", optional): Sort direction (default: "asc")

### Filter Logic
- **All filters are case-insensitive** using SQL LOWER()/UPPER() functions
- **Digimon cards**: Filter by `specialty` (card.specialty) and `rank` (card.level or card.isPartner)
- **Option cards**: Filter by `optionType`:
  - `digivolve`: card.type === "option" AND card.name contains "digivolve"
  - `regular`: card.type === "option" AND card.name does NOT contain "digivolve"
- **Search**: Case-insensitive LIKE query on card.name

### API Response
Returns paginated data with metadata:
```typescript
{
  success: boolean,
  message: string,
  data: MasterCard[],
  pagination: {
    page: number,
    limit: number,
    total: number,
    totalPages: number
  }
}
```

### Sorting Logic
- Clickable column headers for sorting (number, name, type, level, specialty, hp, dpr)
- Toggle sort order: clicking same column toggles asc/desc
- Visual indicators: Font Awesome icons (fa-sort, fa-sort-up, fa-sort-down)
- Default sort: number ascending

### Frontend Implementation
- Reset to page 1 when filters change
- Use `useEffect` with dependencies: `[page, search, specialty, rank, optionType, sortBy, sortOrder]`
- Send query parameters via EdenTreaty: `Eden.api["master-cards"].get({ query: { ... } })`
- Loading state: Show overlay only on card list section, keep filters and pagination visible
- Sort state: Track `sortBy` and `sortOrder` separately
- **Search debouncing**: 500ms delay after user stops typing before triggering API call
  - `searchInput`: Immediate state for input field
  - `search`: Debounced state used in API query
  - Automatic page reset to 1 when search changes

