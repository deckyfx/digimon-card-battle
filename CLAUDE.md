
Default to using Bun instead of Node.js.

For more information, read the Bun API docs in `node_modules/bun-types/docs/**.mdx`.

## Development Instructions

- **NEVER run the server** - The user will run the server manually using `bun run dev`
- **ALWAYS run `bunx tsc --noEmit`** after making code changes to ensure no TypeScript errors
- **NEVER cast to `any` or `unknown`** - Use proper TypeScript types for all variables and function parameters

