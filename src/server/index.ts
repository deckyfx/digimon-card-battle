import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";
import { staticPlugin } from "@elysiajs/static";
import { playersRoutes } from "./routes/players";
import { cardsRoutes } from "./routes/cards";
import { decksRoutes } from "./routes/decks";
import { partnersRoutes } from "./routes/partners";
import { lobbiesRoutes } from "./routes/lobbies";
import { lobbyWsRoutes } from "./routes/lobby-ws";
import { battleWsRoutes } from "./routes/battle-ws";
import { webglRoutes } from "./routes/webgl";
import logger from "../logger";

const PORT = Number(process.env.PORT) || 10020;

// HTTP request logging middleware
const httpLogger = (app: Elysia) =>
  app.onRequest(({ request }) => {
    const url = new URL(request.url);
    logger.http(`${request.method} ${url.pathname}`, {
      method: request.method,
      url: url.pathname,
      timestamp: new Date().toISOString(),
    });
  });

/**
 * Digimon Card Battle API Server with Fullstack Dev Server
 */
const app = new Elysia()
  .use(cors())
  .use(httpLogger)
  // Serve static files from src/web/ (includes /images/cards/)
  // with HMR support
  .use(
    await staticPlugin({
      assets: "src/web",
      prefix: "/",
    })
  )
  // Image proxy endpoint to bypass hotlink protection
  .get("/api/image-proxy", async ({ query }) => {
    const url = query.url;
    if (!url || typeof url !== "string") {
      return new Response("Missing url parameter", { status: 400 });
    }

    // Only allow wikia/fandom URLs for security
    if (!url.includes("wikia.nocookie.net") && !url.includes("fandom.com")) {
      return new Response("Invalid image source", { status: 403 });
    }

    try {
      const response = await fetch(url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; DigimonCardBattle/1.0)",
        },
      });

      if (!response.ok) {
        return new Response("Failed to fetch image", { status: response.status });
      }

      const contentType = response.headers.get("content-type") || "image/webp";
      const imageData = await response.arrayBuffer();

      return new Response(imageData, {
        headers: {
          "Content-Type": contentType,
          "Cache-Control": "public, max-age=86400", // Cache for 24 hours
        },
      });
    } catch (error) {
      return new Response("Error fetching image", { status: 500 });
    }
  })
  // API info endpoint
  .get("/api", () => ({
    name: "Digimon Card Battle API",
    version: "1.0.0",
    endpoints: {
      players: "/api/players",
      cards: "/api/cards",
      decks: "/api/decks",
      partners: "/api/partners",
      lobbies: "/api/lobbies",
      websocket: {
        lobby: "/ws/lobby",
        battle: "/ws/battle",
      },
      demo: {
        webgl: "/webgl",
      },
    },
  }))
  .use(playersRoutes)
  .use(cardsRoutes)
  .use(decksRoutes)
  .use(partnersRoutes)
  .use(lobbiesRoutes)
  .use(lobbyWsRoutes)
  .use(battleWsRoutes)
  .use(webglRoutes)
  .listen(PORT);

logger.info(`🎴 Digimon Card Battle Server started`, {
  port: app.server?.port,
  environment: process.env.NODE_ENV || "development",
  url: `http://localhost:${app.server?.port}`,
});

// Console output now automatically routed through winston logger
console.log(
  `🎴 Digimon Card Battle Server running at http://localhost:${app.server?.port}`
);

export type App = typeof app;
