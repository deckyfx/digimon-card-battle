import { useState, useEffect } from "react";
import { useNavigate, useBlocker, useLoaderData, redirect } from "react-router-dom";
import { usePlayer } from "@react-app/store/authStore";
import { Eden } from "@react-app/lib/api";
import { tryError } from "@utils/tryError";

interface MatchData {
  player1Id: string;
  player1Name: string;
  player2Id: string;
  player2Name: string;
  startedAt: number;
}

export interface BattleData {
  matchData: MatchData;
  opponentId: string;
  opponentName: string;
}

/**
 * Battle route loader
 * Fetches battle data from server before rendering the component
 */
export async function battleLoader(): Promise<BattleData> {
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
 * Battle page component
 * Battle arena where matches take place
 */
function Battle() {
  const navigate = useNavigate();
  const player = usePlayer();
  const battleData = useLoaderData() as BattleData;
  const [isBattleActive, setIsBattleActive] = useState(true);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);

  // Block in-app navigation (React Router) using native useBlocker
  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    // Only block if battle is active and trying to leave this page
    return isBattleActive && currentLocation.pathname !== nextLocation.pathname;
  });

  // Handle blocked navigation with confirmation dialog
  useEffect(() => {
    if (blocker.state === "blocked") {
      setShowLeaveConfirm(true);
    }
  }, [blocker.state]);

  // Block browser close/refresh/back button
  useEffect(() => {
    if (!isBattleActive) return;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      // Modern browsers require returnValue to be set
      e.returnValue = "You are in the middle of a battle! Are you sure you want to leave?";
      return e.returnValue;
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [isBattleActive]);

  // Handle leave confirmation
  const handleConfirmLeave = () => {
    setIsBattleActive(false);
    setShowLeaveConfirm(false);

    // Proceed with blocked navigation
    if (blocker.state === "blocked") {
      blocker.proceed?.();
    }
  };

  const handleCancelLeave = () => {
    setShowLeaveConfirm(false);

    // Reset blocker to cancel navigation
    if (blocker.state === "blocked") {
      blocker.reset?.();
    }
  };

  // Function to end battle (for future use when battle is complete)
  const handleBattleEnd = () => {
    setIsBattleActive(false);
    // Navigate back to home after battle ends
    setTimeout(() => {
      navigate("/");
    }, 100);
  };

  const { opponentName, matchData } = battleData;

  return (
    <main className="min-h-screen bg-base-100 flex items-center justify-center">
      {/* Leave Confirmation Modal */}
      {showLeaveConfirm && (
        <div className="modal modal-open">
          <div className="modal-box">
            <h3 className="font-bold text-lg text-error">
              <i className="fa-solid fa-triangle-exclamation mr-2"></i>
              Leave Battle?
            </h3>
            <p className="py-4">
              You are in the middle of a battle! Leaving now will count as a forfeit and you will lose the match.
            </p>
            <p className="text-warning font-semibold">
              Are you absolutely sure you want to leave?
            </p>
            <div className="modal-action">
              <button
                onClick={handleCancelLeave}
                className="btn btn-primary"
              >
                <i className="fa-solid fa-shield mr-2"></i>
                Stay in Battle
              </button>
              <button
                onClick={handleConfirmLeave}
                className="btn btn-error"
              >
                <i className="fa-solid fa-flag mr-2"></i>
                Forfeit & Leave
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="w-full max-w-6xl mx-auto">
        {/* VS Header */}
        <div className="text-center mb-12">
          <h1 className="text-6xl font-bold mb-8">
            <i className="fa-solid fa-bolt mr-3"></i>
            Battle Arena
          </h1>

          {/* VS Display */}
          <div className="flex items-center justify-center gap-8 mb-8">
            {/* Player 1 (You) */}
            <div className="card bg-primary text-primary-content shadow-2xl p-8 flex-1 max-w-xs">
              <div className="avatar placeholder mb-4 mx-auto">
                <div className="bg-primary-content text-primary rounded-full w-24">
                  <span className="text-4xl font-bold">
                    {player?.displayName.charAt(0).toUpperCase()}
                  </span>
                </div>
              </div>
              <h2 className="text-3xl font-bold mb-2">{player?.displayName}</h2>
              <p className="text-lg opacity-80">You</p>
            </div>

            {/* VS Badge */}
            <div className="flex flex-col items-center">
              <div className="badge badge-error badge-lg text-2xl font-bold px-8 py-6 animate-pulse">
                VS
              </div>
              <div className="text-sm opacity-50 mt-2">
                <i className="fa-solid fa-swords"></i>
              </div>
            </div>

            {/* Player 2 (Opponent) */}
            <div className="card bg-error text-error-content shadow-2xl p-8 flex-1 max-w-xs">
              <div className="avatar placeholder mb-4 mx-auto">
                <div className="bg-error-content text-error rounded-full w-24">
                  <span className="text-4xl font-bold">
                    {opponentName.charAt(0).toUpperCase()}
                  </span>
                </div>
              </div>
              <h2 className="text-3xl font-bold mb-2">{opponentName}</h2>
              <p className="text-lg opacity-80">Opponent</p>
            </div>
          </div>

          {/* Match Info */}
          <div className="alert alert-info max-w-md mx-auto">
            <div className="text-center w-full">
              <p className="font-semibold">
                <i className="fa-solid fa-clock mr-2"></i>
                Match started at {new Date(matchData.startedAt).toLocaleTimeString()}
              </p>
            </div>
          </div>
        </div>

        {/* Battle Area Placeholder */}
        <div className="card bg-base-300 shadow-xl p-12 text-center">
          <h3 className="text-2xl font-bold mb-4">
            <i className="fa-solid fa-gamepad mr-2"></i>
            Battle System Coming Soon
          </h3>
          <p className="opacity-70 mb-6">
            The battle mechanics will be implemented here
          </p>

          {/* Debug controls (remove later) */}
          <div className="space-x-4">
            <button
              onClick={handleBattleEnd}
              className="btn btn-success"
            >
              <i className="fa-solid fa-trophy mr-2"></i>
              End Battle (Debug)
            </button>
            <button
              onClick={() => navigate("/")}
              className="btn btn-warning"
            >
              <i className="fa-solid fa-right-from-bracket mr-2"></i>
              Try to Leave (Test)
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}

export default Battle;
