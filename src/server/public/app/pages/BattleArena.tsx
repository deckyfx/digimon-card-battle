import { useEffect, useRef, useState } from "react";
import { useLoaderData, redirect, useNavigate } from "react-router-dom";
import type { LoaderFunctionArgs } from "react-router-dom";
import { usePlayer, useIsAdmin, useUser } from "@react-app/store/authStore";
import { Eden } from "@react-app/lib/api";
import { tryError } from "@utils/tryError";
import { createPhaserGame } from "@react-app/game/PhaserGame";
import Avatar from "@react-app/components/Avatar";
import type Phaser from "phaser";

interface MatchData {
  player1Id: string;
  player1Name: string;
  player2Id: string;
  player2Name: string;
  startedAt: number;
}

export interface BattleArenaData {
  matchData: MatchData;
  opponentId: string;
  opponentName: string;
  isDevMode?: boolean; // Flag for admin dev bypass
  playAs?: "player1" | "player2"; // Which player to control in dev mode
}

/**
 * Battle Arena route loader
 * Fetches battle data from server before rendering the component
 */
export async function battleArenaLoader({
  request,
}: LoaderFunctionArgs): Promise<BattleArenaData> {
  // Check if admin dev mode bypass
  const url = new URL(request.url);
  const devParam = url.searchParams.get("dev");
  const devMode = devParam === "true";

  console.log("🔍 BattleArena loader - URL:", request.url);
  console.log("🔍 Dev mode param:", devParam, "| Dev mode:", devMode);

  if (devMode) {
    // Get 'as' parameter for player selection
    const playAsParam = url.searchParams.get("as");
    const playAs = playAsParam === "player2" ? ("player2" as const) : ("player1" as const);

    console.log("🔍 Dev mode requested, calling API to create battle...");

    // Call server API to create dev battle (admin check happens on server)
    const [devBattleResponse, devBattleErr] = await tryError(() =>
      Eden.api.battle.dev.post({ query: { playAs } })
    );

    if (devBattleErr || !devBattleResponse?.data?.success || !devBattleResponse?.data.data) {
      console.error("Failed to create dev battle:", devBattleErr);
      throw redirect("/lobby");
    }

    const { matchData, opponentId, opponentName, playAs: confirmedPlayAs } = devBattleResponse.data.data;

    console.log("✅ Dev battle created via API:", {
      player1Id: matchData.player1Id,
      player2Id: matchData.player2Id,
      playAs: confirmedPlayAs,
    });

    return {
      matchData,
      opponentId,
      opponentName,
      isDevMode: true,
      playAs: confirmedPlayAs,
    };
  }

  // Normal flow - fetch actual battle data
  const [response, err] = await tryError(() => Eden.api.battle.current.get());

  if (err || response?.error || !response?.data?.success || !response?.data.data) {
    // Network error, no active battle, or other issues - redirect to lobby
    if (err) {
      console.error("Failed to load battle data:", err);
    } else {
      console.warn("No active battle found, redirecting to lobby");
    }
    throw redirect("/lobby");
  }

  return response.data.data;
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
      isDevMode: battleData.isDevMode,
      playAs: battleData.playAs,
      player1Id: battleData.matchData.player1Id,
      player2Id: battleData.matchData.player2Id,
    });
    console.log("🎮 Current player from store:", player?.id);

    // Create Phaser game instance
    const game = createPhaserGame("phaser-container");
    gameRef.current = game;

    // Pass battle data to Phaser via registry
    game.registry.set("battleData", battleData);

    // Determine which player we are
    const currentPlayerId = battleData.isDevMode
      ? // In dev mode, play as specified player (default player1)
        battleData.playAs === "player2"
        ? battleData.matchData.player2Id
        : battleData.matchData.player1Id
      : // In normal mode, use actual player ID
        String(player?.id);

    console.log("🎮 Computed player ID:", currentPlayerId);
    console.log("🎮 Is dev mode?", battleData.isDevMode);
    console.log("🎮 Play as:", battleData.playAs);

    game.registry.set("playerId", currentPlayerId);
    console.log("🎮 Player ID passed to Phaser:", currentPlayerId);
    if (battleData.isDevMode) {
      const playerName =
        battleData.playAs === "player2"
          ? battleData.matchData.player2Name
          : battleData.matchData.player1Name;
      console.log(`🔧 Dev mode: Playing as ${playerName} (${battleData.playAs})`);
    }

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
      if (!battleData.isDevMode) {
        e.preventDefault();
        e.returnValue = "You are in a battle! Are you sure you want to leave?";
        return e.returnValue;
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [battleData.isDevMode]);

  const handleExitBattle = () => {
    if (battleData.isDevMode) {
      // Dev mode - just go back
      navigate("/");
    } else {
      // Real battle - confirm before leaving
      const confirmed = confirm(
        "Leaving now will count as a forfeit. Are you sure?",
      );
      if (confirmed) {
        navigate("/");
      }
    }
  };

  return (
    <main className="min-h-screen bg-base-300 flex flex-col relative">
      {/* Dev Mode Badge - Floating over header */}
      {battleData.isDevMode && (
        <div className="absolute top-2 left-1/2 transform -translate-x-1/2 z-30">
          <div className="alert alert-warning shadow-lg bg-opacity-95 backdrop-blur-sm">
            <div>
              <i className="fa-solid fa-screwdriver-wrench mr-2"></i>
              <span className="font-semibold">
                DEV MODE: Admin testing with fake battle data
              </span>
            </div>
          </div>
        </div>
      )}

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
              {battleData.isDevMode ? "Exit" : "Forfeit"}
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
