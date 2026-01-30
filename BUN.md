# Bun Development Guidelines

## Core Principle

**Prefer Bun over Node.js unless explicitly overridden.**

**Always use the latest Bun version unless explicitly overridden.**

**Prefer Bun native tools instead of Node.js unless explicitly overridden.**
- Example: Use `Bun.file()` instead of Node.js `fs` module

## General Guidelines

**NEVER run the server unless explicitly told to do so.** The user will manage the server themselves (e.g., `bun run dev`).

## Documentation Standards

**Write concise inline TSDoc for functions, classes, and methods.**

**Add comments explaining complex logic.**

## Project Structure

**Always put all code inside `./src` directory.**

**When creating new Bun projects, always restructure files and folders and update `package.json` accordingly.**

## Creating New Bun Projects

**When creating a new Bun project, unless the context is clear, ask user which type of Bun project they want to create:**

### Project Types

1. **Simple Bun Project**
   - Follow the above guidelines (TypeScript, src directory, env config, etc.)
   - No web server or frontend framework

2. **Web Server Project**                                                       
   - Follow the above guidelines (TypeScript, src directory, env config, etc.)    
   - Use ElysiaJS as the web framework

### Web Server Project Setup

**When creating a web server project, ask the user:**
- Does it need React?
- Does it need Tailwind CSS?

**Setup Rules:**

- **If needs Tailwind CSS**: Setup Bun Tailwind plugin
- **If doesn't need React**: Create basic Elysia server with basic "hello world" end point
- **If needs Elysia + React**: See "ElysiaJS + React with HMR" section below

## ElysiaJS + React with HMR

**Serve React SPA with Hot Module Replacement (HMR) using Bun's built-in capabilities.**

### Simple Example (Recommended Starting Point)

**Minimal setup with modular routes - clean and maintainable:**

#### Directory Structure

```
src/
├── server.ts           # Main server
├── plugins/
│   ├── routeApi.ts     # API routes plugin
│   └── routeApp.ts     # React app plugin
└── public/
    ├── index.html      # HTML entry point
    └── index.tsx       # React app
```

#### Main Server (src/server.ts)

**Clean server with plugin composition:**

```typescript
import { Elysia } from "elysia";
import { apiPlugin } from "./plugins/routeApi";
import { appPlugin } from "./plugins/routeApp";

const app = new Elysia()
  .use(apiPlugin)    // API routes first
  .use(appPlugin)    // React app last (wildcard route)
  .listen(3000);

console.log(`Server running at http://localhost:3000`);

export type App = typeof app;
```

#### API Plugin (src/plugins/routeApi.ts)

**Separate plugin for API routes:**

```typescript
import { Elysia, t } from "elysia";

export const apiPlugin = new Elysia({ prefix: "/api" })
  .get("/hello", () => {
    return { message: "Hello from API!" };
  })
  .post("/echo", ({ body }) => {
    return { echo: body };
  }, {
    body: t.Object({
      message: t.String(),
    }),
  });
```

#### React App Plugin (src/plugins/routeApp.ts)

**Separate plugin for React routes:**

```typescript
import { Elysia } from "elysia";
import index from "../public/index.html";

export const appPlugin = new Elysia()
  .get("/", index)
  .get("/*", index);  // Client-side routing
```

**Key points:**
- Main server only composes plugins
- Each plugin is a separate file
- Use `.use()` to add plugins to main app
- Order matters: API routes before wildcard React route

#### HTML Entry (src/public/index.html)

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Hello World</title>
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="index.tsx"></script>
  </body>
</html>
```

#### React App (src/public/index.tsx)

```typescript
import React from "react";
import ReactDOM from "react-dom/client";

function App() {
  return <h1>Hello World!</h1>;
}

const root = document.getElementById("root");
if (root) {
  ReactDOM.createRoot(root).render(<App />);
}
```

#### Install Dependencies & Run

**First, install dependencies:**

```bash
bun install
```

**Required dependencies:**
```bash
bun add elysia react react-dom
bun add -d @types/react @types/react-dom
```

**Then run the server:**

```bash
bun run src/server.ts
```

Visit http://localhost:3000 and you'll see "Hello World!" with HMR enabled.

**Key Points:**
- ✅ Import HTML file directly in server (enables HMR)
- ✅ Use `<script type="module">` to load React
- ✅ Wildcard route (`/*`) for client-side routing
- ✅ No build step - TypeScript and React work directly

### Type-Safe API Calls with Eden Treaty

**IMPORTANT: Always use Eden Treaty for client-server communication - NEVER use `fetch` directly.**

Eden Treaty provides end-to-end type safety between your React app and Elysia server.

#### Install Eden Treaty

```bash
bun add @elysiajs/eden
```

#### Setup Eden Client (src/lib/api.ts)

```typescript
import { treaty } from "@elysiajs/eden";
import type { App } from "../server";

// Create type-safe API client
export const api = treaty<App>("localhost:3000");
```

#### Use in React Components

```typescript
import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import { api } from "./lib/api";

function App() {
  const [message, setMessage] = useState("");

  useEffect(() => {
    // Type-safe API call - autocomplete and type checking!
    api.api.hello.get().then(({ data }) => {
      if (data) {
        setMessage(data.message);  // ✅ TypeScript knows the shape
      }
    });
  }, []);

  const handleEcho = async () => {
    // POST with type-safe body
    const { data } = await api.api.echo.post({
      message: "Hello Server!",  // ✅ TypeScript validates this
    });

    if (data) {
      console.log(data.echo);  // ✅ TypeScript knows this exists
    }
  };

  return (
    <div>
      <h1>{message}</h1>
      <button onClick={handleEcho}>Echo</button>
    </div>
  );
}

const root = document.getElementById("root");
if (root) {
  ReactDOM.createRoot(root).render(<App />);
}
```

#### Benefits of Eden Treaty

- ✅ **Full type safety** - TypeScript knows request/response types
- ✅ **Autocomplete** - Get suggestions for routes and properties
- ✅ **Compile-time validation** - Catch errors before runtime
- ✅ **Refactor-safe** - Rename server routes and client updates automatically
- ✅ **No manual types** - Types derived directly from server

#### Anti-Pattern (Don't Do This)

```typescript
// ❌ BAD - No type safety, manual types, prone to errors
const response = await fetch("/api/hello");
const data: { message: string } = await response.json();  // Manual typing!

// ✅ GOOD - Full type safety from server
const { data } = await api.api.hello.get();  // Types automatic!
```

### Adding Tailwind CSS (Optional)

**Install Tailwind CSS and Bun plugin:**

```bash
bun add tailwindcss
bun add -d bun-plugin-tailwind
```

**Configure in bunfig.toml:**

```toml
[serve.static]
plugins = ["bun-plugin-tailwind"]
```

**Create global.css (e.g., src/public/global.css):**

```css
@import "tailwindcss";

/* Your custom styles */
:root {
  font-family: system-ui, sans-serif;
}
```

**Update HTML to include Tailwind:**

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Hello World</title>
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <!-- bun-plugin-tailwind serves this automatically -->
    <link rel="stylesheet" href="tailwindcss" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="index.tsx"></script>
  </body>
</html>
```

**No tailwind.config.js needed!** The `bun-plugin-tailwind` handles everything automatically.

### Benefits

- ⚡ **Fast HMR** - Bun's built-in hot module replacement
- 🔥 **No build step** - TypeScript and React work directly
- 🎯 **Simple setup** - Just 3 files to get started
- 📦 **Single bundle** - Backend and frontend in one project

## Database Access

**If asked to add database access, use Drizzle ORM as default unless explicitly overridden.**

**Use Repository Store architecture pattern for all database operations.**

### Repository Store Pattern

**All database operations MUST use Store classes (Repository pattern).**

**Key Principles:**
1. **Single Source of Truth** - Centralized database operations and business logic
2. **Static Class Pattern** - Static methods, no instantiation needed
3. **Business Logic Enforcement** - Rules enforced in one place (e.g., "max 6 unique cards")
4. **Type Safety** - Full TypeScript support with proper return types
5. **DRY Principle** - Avoid duplicating SQL queries across codebase

**Store Class Structure:**

```typescript
import { db } from "@db/index";
import { users } from "@db/schema";
import { eq } from "drizzle-orm";
import type { User } from "@db/schema";

/**
 * UserStore - handles user authentication
 */
export class UserStore {
  /**
   * Sign up new user
   */
  static async signup(username: string, password: string): Promise<User> {
    // Hash password
    const hashedPassword = await Bun.password.hash(password);

    // Create user
    const [user] = await db
      .insert(users)
      .values({ username, password: hashedPassword })
      .returning();

    return user;
  }

  /**
   * Sign in user
   */
  static async signin(username: string, password: string): Promise<User | null> {
    // Find user
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.username, username))
      .limit(1);

    if (!user) return null;

    // Verify password
    const isValid = await Bun.password.verify(password, user.password);
    if (!isValid) return null;

    return user;
  }
}
```

**Usage in API Handlers:**

```typescript
// Sign up
const user = await UserStore.signup(username, password);

// Sign in
const user = await UserStore.signin(username, password);
if (!user) {
  return { success: false, message: "Invalid credentials" };
}
```

## Environment Configuration

**When creating a Bun project, also create a `.env` file.**

**Then create a singleton env-config class that makes the env access typed.**

### Typed Environment Access Pattern

Create a singleton class for type-safe environment configuration:

```typescript
/**
 * Singleton class for typed environment configuration
 */
class EnvConfig {
  private static instance: EnvConfig;

  private constructor() {
    // Private constructor prevents direct instantiation
  }

  /**
   * Get the singleton instance
   */
  static getInstance(): EnvConfig {
    if (!EnvConfig.instance) {
      EnvConfig.instance = new EnvConfig();
    }
    return EnvConfig.instance;
  }

  /**
   * Server port from environment or default 3000
   */
  get SERVER_PORT(): number {
    const port = Bun.env.SERVER_PORT;
    return port ? parseInt(port, 10) : 3000;
  }

  /**
   * Database URL (required)
   */
  get DATABASE_URL(): string {
    const url = Bun.env.DATABASE_URL;
    if (!url) {
      throw new Error("DATABASE_URL is required in environment");
    }
    return url;
  }

  /**
   * API key (optional)
   */
  get API_KEY(): string | undefined {
    return Bun.env.API_KEY;
  }
}

// Export singleton instance
export const envConfig = EnvConfig.getInstance();
```

**Usage:**
```typescript
import { envConfig } from './env-config';

// Type-safe access with defaults
const port = envConfig.SERVER_PORT; // number

// Required variables (throws if missing)
const dbUrl = envConfig.DATABASE_URL; // string

// Optional variables
const apiKey = envConfig.API_KEY; // string | undefined
```

## Type Safety

**When creating a project, add a typecheck runner that executes `tsc`.**

**Must check typechecks after edits.**

**Always yearn for 0 type errors!**

**Avoid using `any` cast and `unknown` cast.**

**When logic is too complex that seems to need casting to `any` or `unknown`, prompt user to discuss it or leave it alone.**

## Error Handling

**Prefer Go-style error handling over try-catch blocks.**

**Reason: `catch` always gives error with type `any`, which violates our type safety principles.**

**May need to discuss with user to create helper functions for Go-style error handling.**

### Error Type Rules

**NEVER throw non-Error types.** Always throw `Error` instances or custom errors extending `Error`.

**Must declare custom Error classes extending `Error` type if needed.**

**Example:**
```typescript
class ValidationError extends Error {
  constructor(message?: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

class NetworkError extends Error {
  constructor(message?: string, public statusCode: number) {
    super(message);
    this.name = 'NetworkError';
  }
}
```

**Unexpected errors MUST re-throw (fail-fast for programming bugs).**

### Go-Style Error Handling Patterns

#### Async Versions

**Simple async error handling:**
```typescript
function catchError<T>(promise: Promise<T>): Promise<[undefined, T] | [Error]> {
  return promise
    .then((data) => {
      return [undefined, data] as [undefined, T];
    })
    .catch((error) => [error]);
}

// Usage
const [error, data] = await catchError(fetchUser());
if (error) {
  console.error("Failed to fetch user:", error);
  return;
}
// Use data safely here
```

**Type-safe async error handling:**
```typescript
function catchErrorTyped<T, E extends new (message?: string) => Error>(
  promise: Promise<T>,
  errorToCatch?: E[],
): Promise<[undefined, T] | [InstanceType<E>]> {
  return promise
    .then((data) => {
      return [undefined, data] as [undefined, T];
    })
    .catch((error) => {
      if (errorToCatch === undefined) {
        return [error];
      }
      if (errorToCatch.some((e) => error instanceof e)) {
        return [error];
      }
      throw error; // Re-throw unexpected errors
    });
}

// Usage with custom errors
const [error, user] = await catchErrorTyped(
  fetchUser(id),
  [ValidationError, NetworkError]
);
if (error) {
  if (error instanceof ValidationError) {
    // Handle validation error
  } else if (error instanceof NetworkError) {
    // Handle network error
  }
  return;
}
// Use user safely here
```

#### Sync Versions

**Simple sync error handling:**
```typescript
function catchErrorSync<T>(fn: () => T): [undefined, T] | [Error] {
  try {
    const data = fn();
    return [undefined, data];
  } catch (error) {
    return [error instanceof Error ? error : new Error(String(error))];
  }
}

// Usage
const [error, result] = catchErrorSync(() => JSON.parse(jsonString));
if (error) {
  console.error("Failed to parse JSON:", error);
  return;
}
// Use result safely here
```

**Type-safe sync error handling:**
```typescript
function catchErrorTypedSync<T, E extends new (message?: string) => Error>(
  fn: () => T,
  errorToCatch?: E[],
): [undefined, T] | [InstanceType<E>] {
  try {
    const data = fn();
    return [undefined, data];
  } catch (error) {
    if (errorToCatch === undefined) {
      return [error instanceof Error ? error : new Error(String(error))] as [InstanceType<E>];
    }
    if (errorToCatch.some((e) => error instanceof e)) {
      return [error as InstanceType<E>];
    }
    throw error; // Re-throw unexpected errors
  }
}

// Usage with custom errors
const [error, data] = catchErrorTypedSync(
  () => parseConfig(configString),
  [ValidationError, ParseError]
);
if (error) {
  if (error instanceof ValidationError) {
    // Handle validation error
  } else if (error instanceof ParseError) {
    // Handle parse error
  }
  return;
}
// Use data safely here
```

