# GEMINI.md

## Project Overview

This is a full-stack web application for playing a Digimon card battle game.

**Key Technologies:**

*   **Backend:**
    *   **Runtime:** Bun
    *   **Framework:** ElysiaJS
    *   **Database:** SQLite
    *   **ORM:** Drizzle
    *   **Real-time:** WebSockets for lobby and battle functionality
*   **Frontend:**
    *   **Framework:** React
    *   **Styling:** Tailwind CSS

**Architecture:**

The project is a monorepo with the backend and frontend code in the `src` directory.

*   **`src/server`**: Contains the ElysiaJS backend, with routes, WebSocket handlers, and other server-side logic.
*   **`src/web`**: Contains the React frontend, including components, pages, and API client.
*   **`src/db`**: Contains the Drizzle ORM schema and migration scripts.
*   **`src/system`**: Contains the core game logic and classes.

## Building and Running

### Installation

To install dependencies, run:

```bash
bun install
```

### Development

To run the development server (which serves both the frontend and backend with hot-reloading), run:

```bash
bun run dev
```

The application will be available at `http://localhost:10020`.

### Database

The project uses Drizzle ORM to manage the SQLite database.

*   To generate a new migration based on schema changes:
    ```bash
    bun run db:generate
    ```
*   To apply migrations:
    ```bash
    bun run db:push
    ```
*   To seed the database with initial data:
    ```bash
    bun run db:seed
    ```

## Development Conventions

*   **Code Style:** The project uses TypeScript for both the backend and frontend. Code should be formatted according to the project's Prettier configuration.
*   **API:** The frontend communicates with the backend via a RESTful API and WebSockets. The API client and type definitions are in `src/web/api.ts`.
*   **Routing:** The frontend uses a simple hash-based router.
*   **State Management:** The frontend uses React hooks for state management.
