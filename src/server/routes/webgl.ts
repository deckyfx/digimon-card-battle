import { Elysia } from "elysia";
import { staticPlugin } from "@elysiajs/static";

/**
 * WebGL/Phaser demo routes
 * Serves a standalone React app for the Phaser game
 */
export const webglRoutes = new Elysia()
  /**
   * Serve WebGL React app
   */
  .use(
    await staticPlugin({
      assets: "src/webgl",
      prefix: "/webgl",
    })
  );
