/**
 * MockPlayerClient
 * Standalone headless client that simulates a real player
 * Uses event-driven architecture with EdenTreaty WebSockets
 */

import { treaty } from "@elysiajs/eden";
import type { App } from "@src/server/index";
import { flow, type ActionFlow } from "./ActionFlow";
import type { MOCK_PLAYER_TENDENCY } from "./parameter";
import {
  createSigninFlow,
  createLobbyFlow,
  createPassiveChallengeFlow,
  createActiveChallengeFlow,
  createAcceptChallengeWorkflow,
  createBattleRoomWorkflow,
  createBattleConnectWorkflow,
  type MockPlayerContext,
  type LobbyEventHandlers,
} from "./actions";

/**
 * MockPlayerClient
 * Uses ActionFlow engine and EdenTreaty for type-safe API/WebSocket calls
 * Implements MockPlayerContext so the instance itself becomes the context
 * Event-driven architecture: WebSocket events trigger workflow handlers
 */
export class MockPlayerClient implements MockPlayerContext {
  // Configuration (readonly for safety)
  readonly serverUrl: string;
  readonly username: string;
  readonly password: string;
  readonly tendency: MOCK_PLAYER_TENDENCY;

  // Auth state (public to match interface)
  playerId?: string;
  displayName?: string;

  // Lobby state (public to match interface)
  socketId?: string; // Socket ID from server for routing
  lobbyWs?: ReturnType<typeof this.eden.ws.lobby.subscribe>;
  lobbyConnected: boolean = false;
  playersInLobby: Array<{ playerId: string; displayName: string }> = [];

  // Challenge state (public to match interface)
  challenged: boolean = false;
  challengerId?: string;
  challengerName?: string;
  challengerSocketId?: string; // Challenger's socket ID for response routing

  // Battle state (public to match interface)
  roomId?: string;
  battleSocketId?: string; // Battle socket ID from server
  battleWs?: ReturnType<typeof this.eden.ws.battle.subscribe>;
  firstPlayer?: string; // ID of the player who goes first
  mulliganCount: number = 0; // How many mulligan prompts have been answered

  // Internal properties (private)
  private eden: ReturnType<typeof treaty<App>>;
  private mainFlow: ActionFlow<MockPlayerContext>;
  readonly authCookieRef = { value: "" }; // Mutable reference for auth cookie
  private isCleaningUp = false; // Prevent double cleanup

  constructor(
    serverUrl: string,
    username: string,
    password: string,
    tendency: MOCK_PLAYER_TENDENCY,
  ) {
    this.serverUrl = serverUrl;
    this.username = username;
    this.password = password;
    this.tendency = tendency;

    // Create EdenTreaty client for type-safe API/WebSocket calls
    this.eden = treaty<App>(this.serverUrl);

    // Build the main workflow
    this.mainFlow = this.buildMainFlow();

    // Setup graceful shutdown handlers
    this.setupSignalHandlers();
  }

  /**
   * Start the MockPlayer
   * Executes the full workflow: signin → lobby → wait for events
   * Passes the class instance itself as context
   */
  async start(): Promise<void> {
    try {
      // Pass 'this' as context - the class instance becomes the context
      await this.mainFlow.execute(this);
    } catch (error) {
      // Error occurred, cleanup and exit with error code
      console.error("❌ MockPlayer crashed:", error);
      await this.cleanup();
      process.exit(1);
    } finally {
      // Normal exit, cleanup
      await this.cleanup();
    }
  }

  /**
   * Cleanup function - closes all WebSocket connections
   * Called on exit, error, or signal (SIGINT/SIGTERM)
   */
  private async cleanup(): Promise<void> {
    if (this.isCleaningUp) {
      return; // Already cleaning up, prevent double cleanup
    }

    this.isCleaningUp = true;
    console.log("\n🧹 Cleaning up...");

    // Close lobby WebSocket
    if (this.lobbyWs) {
      try {
        console.log("   Closing lobby WebSocket...");
        this.lobbyWs.close();
        this.lobbyConnected = false;
      } catch (error) {
        console.error("   Error closing lobby WebSocket:", error);
      }
    }

    // Close battle WebSocket
    if (this.battleWs) {
      try {
        console.log("   Closing battle WebSocket...");
        this.battleWs.close();
      } catch (error) {
        console.error("   Error closing battle WebSocket:", error);
      }
    }

    console.log("✅ Cleanup complete");
  }

  /**
   * Setup signal handlers for graceful shutdown
   * Handles SIGINT (Ctrl+C) and SIGTERM
   */
  private setupSignalHandlers(): void {
    const handleShutdown = async (signal: string) => {
      console.log(`\n⚠️  Received ${signal} - shutting down gracefully...`);
      await this.cleanup();
      process.exit(0);
    };

    // Handle Ctrl+C (SIGINT)
    process.on("SIGINT", () => handleShutdown("SIGINT"));

    // Handle termination signal (SIGTERM)
    process.on("SIGTERM", () => handleShutdown("SIGTERM"));

    // Handle uncaught exceptions
    process.on("uncaughtException", async (error) => {
      console.error("❌ Uncaught exception:", error);
      await this.cleanup();
      process.exit(1);
    });

    // Handle unhandled promise rejections
    process.on("unhandledRejection", async (reason) => {
      console.error("❌ Unhandled rejection:", reason);
      await this.cleanup();
      process.exit(1);
    });
  }

  /**
   * Build the main ActionFlow workflow
   * Event-driven architecture: WebSocket events trigger workflows
   */
  private buildMainFlow(): ActionFlow<MockPlayerContext> {
    // Create event handlers that trigger workflows
    const lobbyHandlers: LobbyEventHandlers = {
      // When challenge is received → trigger accept workflow (passive mode)
      onChallengeReceived: async (ctx) => {
        if (ctx.tendency === "passive") {
          await createAcceptChallengeWorkflow().execute(ctx);
        }
      },

      // When challenge is accepted → trigger create room workflow (active mode)
      onChallengeAccepted: async (ctx, challengedId) => {
        if (ctx.tendency === "active") {
          await createBattleRoomWorkflow(
            this.eden,
            this.authCookieRef,
            challengedId
          ).execute(ctx);
        }
      },

      // When room is ready → trigger battle connect workflow
      onRoomReady: async (ctx) => {
        await createBattleConnectWorkflow(this.eden).execute(ctx);
      },
    };

    return flow<MockPlayerContext>()
      .log("=== MockPlayer Starting ===")
      .step((ctx) =>
        createSigninFlow(this.eden, this.authCookieRef).execute(ctx),
      )
      .step((ctx) => createLobbyFlow(this.eden, lobbyHandlers).execute(ctx))
      .log("=== MockPlayer in Lobby ===")
      .branch(
        (ctx) => ctx.tendency === "passive",
        // PASSIVE: Just log and wait for events
        createPassiveChallengeFlow(),
        // ACTIVE: Challenge someone (TODO: Phase 3)
        createActiveChallengeFlow(),
      )
      .log("=== MockPlayer Event Loop Active ===")
      .log("   (Waiting for WebSocket events...)")
      // Keep the process alive - WebSocket handlers will trigger workflows
      .delay(600000) // 10 minutes timeout
      .log("=== MockPlayer Timeout ===")
      .onError(async (error) => {
        console.error("❌ MockPlayer fatal error:", error.message);
        // Cleanup will be called by finally block in start()
        // Just rethrow to trigger finally
        throw error;
      });
  }
}
