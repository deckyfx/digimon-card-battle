import { useEffect, useRef, useState } from "react";
import { useLoaderData, redirect, useNavigate } from "react-router-dom";
import type { LoaderFunctionArgs } from "react-router-dom";
import { usePlayer, useIsAdmin, useUser } from "@react-app/store/authStore";
import { Eden } from "@react-app/lib/api";
import { tryError } from "@utils/tryError";
import { createPhaserGame } from "@react-app/game/PhaserGame";
import Avatar from "@react-app/components/Avatar";
import type Phaser from "phaser";
import { EventBus } from "@react-app/game/EventBus";

interface MatchData {
  player1Id: string;
  player1Name: string;
  player2Id: string;
  player2Name: string;
  startedAt: number;
}

export interface BattleArenaData {
  roomId: string; // Battle room ID from database
  matchData: MatchData;
  opponentId: string;
  opponentName: string;
}

/**
 * Battle Arena route loader
 * Fetches battle data from server before rendering the component
 */
export async function battleArenaLoader({
  request,
}: LoaderFunctionArgs): Promise<BattleArenaData> {
  const url = new URL(request.url);
  const roomId = url.searchParams.get("roomId");

  if (!roomId) {
    console.warn("No room ID provided, redirecting to lobby");
    throw redirect("/lobby");
  }

  console.log(`🔍 Fetching battle room data: ${roomId}`);

  // Fetch room data from /api/battle/rooms/:roomId
  const [response, err] = await tryError(() =>
    Eden.api.battle.rooms({ roomId }).get()
  );

  if (err || response?.error || !response?.data?.success || !response?.data.data) {
    // Network error, room not found, or other issues - redirect to lobby
    if (err) {
      console.error("Failed to load battle room:", err);
    } else {
      console.warn("Battle room not found, redirecting to lobby");
    }
    throw redirect("/lobby");
  }

  const roomData = response.data.data;

  console.log("✅ Battle room loaded:", {
    roomId: roomData.roomId,
    status: roomData.status,
    player1Id: roomData.player1Id,
    player2Id: roomData.player2Id,
  });

  // Fetch player data for both players
  const [player1Response, player1Err] = await tryError(() =>
    Eden.api.players({ id: roomData.player1Id }).get()
  );
  const [player2Response, player2Err] = await tryError(() =>
    Eden.api.players({ id: roomData.player2Id }).get()
  );

  if (player1Err || !player1Response?.data?.success || !player1Response?.data.data) {
    console.error("Failed to fetch player 1 data:", player1Err);
    throw redirect("/lobby");
  }
  if (player2Err || !player2Response?.data?.success || !player2Response?.data.data) {
    console.error("Failed to fetch player 2 data:", player2Err);
    throw redirect("/lobby");
  }

  const player1Name = player1Response.data.data.displayName;
  const player2Name = player2Response.data.data.displayName;

  // Construct matchData from room response
  const matchData: MatchData = {
    player1Id: roomData.player1Id,
    player1Name,
    player2Id: roomData.player2Id,
    player2Name,
    startedAt: roomData.startedAt || roomData.createdAt,
  };

  // Determine opponent - for now, assume we're player 1
  // TODO: Get actual player ID from auth store and determine which player we are
  const opponentId = roomData.player2Id;
  const opponentName = player2Name;

  return {
    roomId,
    matchData,
    opponentId,
    opponentName,
  };
}

/**
 * Battle Arena page component
 * Renders Phaser game engine for battle
 */
function BattleArena() {
  const navigate = useNavigate();
  const player = usePlayer();
  const user = useUser();
  const isAdmin = useIsAdmin();
  const battleData = useLoaderData() as BattleArenaData;
  const gameRef = useRef<Phaser.Game | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isGameReady, setIsGameReady] = useState(false);

  // Initialize Phaser game
  useEffect(() => {
    if (!containerRef.current || gameRef.current) return;

    console.log("🎮 Initializing Phaser game...");
    console.log("🎮 BattleData received:", {
      roomId: battleData.roomId,
      player1Id: battleData.matchData.player1Id,
      player2Id: battleData.matchData.player2Id,
    });
    console.log("🎮 Current player from store:", player?.id);

    // Create Phaser game instance
    const game = createPhaserGame("phaser-container");
    gameRef.current = game;

    // Pass battle data to Phaser via registry
    game.registry.set("battleData", battleData);

    // Determine which player we are using actual player ID from store
    const currentPlayerId = String(player?.id);

    console.log("🎮 Current player ID:", currentPlayerId);

    game.registry.set("playerId", currentPlayerId);
    console.log("🎮 Player ID passed to Phaser:", currentPlayerId);

    setIsGameReady(true);

    console.log("✅ Phaser game initialized with battle data");

    // Cleanup on unmount
    return () => {
      if (gameRef.current) {
        console.log("🧹 Destroying Phaser game...");
        gameRef.current.destroy(true);
        gameRef.current = null;
      }
    };
  }, [battleData, player, user]);

  // Block browser close/refresh during battle
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "You are in a battle! Are you sure you want to leave?";
      return e.returnValue;
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, []);

  // Listen for battle events from Phaser (via EventBus)
  useEffect(() => {
    console.log("📡 BattleArena: Setting up EventBus listeners");

    /**
     * Helper function to gracefully destroy Phaser and navigate
     */
    const destroyGameAndNavigate = (path: string) => {
      if (gameRef.current) {
        console.log("🧹 Gracefully destroying Phaser game before navigation...");
        try {
          gameRef.current.destroy(true);
          gameRef.current = null;
        } catch (error) {
          console.error("Error destroying Phaser game:", error);
        }
      }

      // Small delay to ensure cleanup completes
      setTimeout(() => {
        navigate(path);
      }, 100);
    };

    // Handle opponent disconnect
    const unsubscribeOpponentLeft = EventBus.on('battle:opponent-left', (data) => {
      console.log("📡 BattleArena: Received opponent-left event", data);
      alert(`Opponent has disconnected: ${data.message}\n\nReturning to lobby...`);
      destroyGameAndNavigate('/lobby');
    });

    // Handle battle errors
    const unsubscribeError = EventBus.on('battle:error', (data) => {
      console.error("📡 BattleArena: Received battle error", data);
      alert(`Battle error: ${data.message}`);
      // Don't navigate on error, just show message
    });

    // Handle battle ended
    const unsubscribeBattleEnded = EventBus.on('battle:ended', (data) => {
      console.log("📡 BattleArena: Battle ended", data);
      alert(`Battle ended: ${data.reason}`);
      destroyGameAndNavigate('/lobby');
    });

    // Cleanup subscriptions on unmount
    return () => {
      console.log("📡 BattleArena: Cleaning up EventBus listeners");
      unsubscribeOpponentLeft();
      unsubscribeError();
      unsubscribeBattleEnded();
    };
  }, [navigate]);

  const handleExitBattle = () => {
    // Confirm before leaving battle
    const confirmed = confirm(
      "Leaving now will count as a forfeit. Are you sure?"
    );
    if (confirmed) {
      navigate("/");
    }
  };

  return (
    <main className="min-h-screen bg-base-300 flex flex-col relative">
      {/* Battle Info Header Bar */}
      <div className="bg-base-100 shadow-lg px-6 py-3">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-6">
            {/* Player 1 */}
            <div className="flex items-center gap-2">
              <Avatar name={battleData.matchData.player1Name} size="sm" />
              <span className="font-semibold text-primary">
                {battleData.matchData.player1Name}
              </span>
            </div>

            {/* VS */}
            <div className="badge badge-lg">VS</div>

            {/* Player 2 */}
            <div className="flex items-center gap-2">
              <Avatar name={battleData.matchData.player2Name} size="sm" />
              <span className="font-semibold text-error">
                {battleData.matchData.player2Name}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Game Status */}
            {isGameReady ? (
              <span className="text-success text-sm">
                <i className="fa-solid fa-circle mr-2"></i>
                Game Engine Ready
              </span>
            ) : (
              <span className="text-warning text-sm">
                <i className="fa-solid fa-spinner fa-spin mr-2"></i>
                Loading Game Engine...
              </span>
            )}

            {/* Exit Button */}
            <button
              onClick={handleExitBattle}
              className="btn btn-sm btn-ghost"
            >
              <i className="fa-solid fa-right-from-bracket mr-2"></i>
              Forfeit
            </button>
          </div>
        </div>
      </div>

      {/* Game Container */}
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="relative">

        {/* Phaser Game Container */}
        <div className="card bg-base-100 shadow-2xl">
          <div className="card-body p-0">
            <div
              id="phaser-container"
              ref={containerRef}
              className="rounded-box overflow-hidden"
              style={{
                width: "1280px",
                maxWidth: "100%",
                aspectRatio: "16/9",
              }}
            />
          </div>
        </div>
        </div>
      </div>
    </main>
  );
}

export default BattleArena;
