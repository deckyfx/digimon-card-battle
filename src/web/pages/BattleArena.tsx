import React, { useState } from "react";
import { navigate } from "../App";
import {
  useBattleSocket,
  type BattleCard,
  type PlayerBattleState,
  type ActionRequired,
} from "../hooks/useBattleSocket";
import { CardFrame } from "../components/CardFrame";
import cardBackImg from "../images/cards/back.png";

interface Props {
  battleId: string;
  playerId: string;
}

/**
 * Card type for UI (same as api.ts Card type)
 */
interface Card {
  number: string;
  name: string;
  type: "digimon" | "option";
  level: string;
  specialty: string;
  hp: number;
  dpr: number; // Digivolve Point Required
  dpb: number; // Digivolve Point Bonus
  cAttack: string;
  cPow: number;
  tAttack: string;
  tPow: number;
  xAttack: string;
  xPow: number;
  xEffect: string;
  xEffectSpeed: number;
  support: string;
  supportSpeed: number;
  isPartner: boolean;
  imgSrc: string;
}

/**
 * Convert server BattleCard to Card type for CardFrame
 */
function battleCardToCard(bc: BattleCard): Card {
  return {
    number: bc.number,
    name: bc.name,
    type: bc.type,
    level: bc.level,
    specialty: bc.specialty,
    hp: bc.hp,
    dpr: bc.dpr,
    dpb: bc.dpb,
    cAttack: bc.cAttack,
    cPow: bc.cPow,
    tAttack: bc.tAttack,
    tPow: bc.tPow,
    xAttack: bc.xAttack,
    xPow: bc.xPow,
    xEffect: bc.xEffect,
    xEffectSpeed: bc.xEffectSpeed,
    support: bc.support,
    supportSpeed: bc.supportSpeed,
    isPartner: false,
    imgSrc: bc.imgSrc,
  };
}

/**
 * Battle Arena - Card game battlefield UI
 * State is controlled by the server via WebSocket
 */
export function BattleArena({ battleId, playerId }: Props) {
  const {
    battleState,
    myPlayerNumber,
    connected,
    error,
    battleEnd,
    actionRequired,
    sendMulliganDecision,
    selectActiveDigimon,
    sendArmorDigivolveDecision,
    selectDPCard,
    sendDigivolveDecision,
    sendEndPreparationDecision,
    selectAttack,
    selectSupportCard,
    confirmSupportDecision,
  } = useBattleSocket(battleId, playerId);

  const [hoveredCard, setHoveredCard] = useState<Card | null>(null);
  const [hoverPos, setHoverPos] = useState({ x: 0, y: 0 });
  const [selectedSupportSource, setSelectedSupportSource] = useState<"hand" | "dp" | null>(null);

  // Handle card hover for tooltip
  const handleCardHover = (card: Card | null, e?: React.MouseEvent) => {
    if (card && e) {
      setHoveredCard(card);
      setHoverPos({ x: e.clientX, y: e.clientY });
    } else {
      setHoveredCard(null);
    }
  };

  // Loading / Connecting state
  if (!battleState) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-black text-white">
        <div className="text-2xl mb-4">
          {error ? `Error: ${error}` : connected ? "Loading battle..." : "Connecting..."}
        </div>
        {!connected && (
          <div className="text-gray-400 animate-pulse">
            Waiting for connection to server...
          </div>
        )}
        <button
          onClick={() => navigate(`/lobbies/${playerId}`)}
          className="mt-4 bg-gray-700 hover:bg-gray-600 text-white px-4 py-2 rounded"
        >
          Back to Lobbies
        </button>
      </div>
    );
  }

  // Waiting for opponent
  if (battleState.phase === "waiting") {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-black text-white">
        <div className="text-2xl mb-4">Waiting for opponent...</div>
        <div className="text-gray-400">
          {battleState.player1.playerName} vs {battleState.player2.playerName || "???"}
        </div>
        <div className="mt-4 animate-pulse text-blue-400">
          Battle will start when both players connect
        </div>
        <button
          onClick={() => navigate(`/lobbies/${playerId}`)}
          className="mt-6 bg-gray-700 hover:bg-gray-600 text-white px-4 py-2 rounded"
        >
          Leave Battle
        </button>
      </div>
    );
  }

  // Battle ended
  if (battleEnd) {
    const didWin = myPlayerNumber === battleEnd.winner;
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-black text-white">
        <div
          className={`text-4xl font-bold mb-4 ${didWin ? "text-green-400" : "text-red-400"}`}
        >
          {didWin ? "VICTORY!" : "DEFEAT"}
        </div>
        <div className="text-gray-400 mb-6">{battleEnd.reason}</div>
        <button
          onClick={() => navigate(`/lobbies/${playerId}`)}
          className="bg-blue-600 hover:bg-blue-500 text-white px-6 py-3 rounded-lg"
        >
          Return to Lobby
        </button>
      </div>
    );
  }

  // Determine which player is "me" and which is "opponent"
  const isPlayer1 = myPlayerNumber === 1;
  const myState = isPlayer1 ? battleState.player1 : battleState.player2;
  const opponentState = isPlayer1 ? battleState.player2 : battleState.player1;
  const currentTurn = battleState.currentTurn;
  const isMyTurn = myPlayerNumber === currentTurn;

  // Helper: Get top card from activeDigimon stack (the current active form)
  const getTopActiveCard = (stack: BattleCard[]): BattleCard | null => {
    return stack.length > 0 ? stack[stack.length - 1]! : null;
  };

  const myActiveDigimon = getTopActiveCard(myState.activeDigimon);
  const opponentActiveDigimon = getTopActiveCard(opponentState.activeDigimon);

  // Check if we need to show pick buttons
  const showPickButtons =
    actionRequired?.action === "select_active_digimon" && isMyTurn;
  const validCardIds = actionRequired?.validCardIds || [];

  return (
    <div className="h-screen w-screen flex bg-black">
      {/* Left Debug Panel */}
      <div className="w-48 bg-gray-900 border-r border-gray-700 p-3 flex flex-col">
        <div className="text-purple-400 font-bold text-sm mb-4">Battle Info</div>
        <div className="text-gray-400 text-xs space-y-2">
          <div>
            Phase: <span className="text-white">{battleState.phase}</span>
          </div>
          <div>
            Turn: <span className="text-white">{battleState.turnCount}</span>
          </div>
          <div>
            Current:{" "}
            <span className={isMyTurn ? "text-green-400" : "text-red-400"}>
              {isMyTurn ? "Your turn" : "Opponent's turn"}
            </span>
          </div>
          <div className="border-t border-gray-700 pt-2 mt-2">
            <span className={connected ? "text-green-400" : "text-red-400"}>
              {connected ? "Connected" : "Disconnected"}
            </span>
          </div>
        </div>

        {/* Debug Buttons */}
        <div className="mt-4 space-y-2">
          <button
            onClick={() => {
              console.log("=== MY HAND DEBUG ===");
              console.log(`Hand size: ${myState.hand.length}`);
              console.log("Cards:", myState.hand.map(c => ({ id: c.id, name: c.name, type: c.type })));
              console.log("Full state:", myState);
            }}
            className="w-full bg-purple-600 hover:bg-purple-500 text-white text-xs px-2 py-1 rounded"
          >
            Log My Hand
          </button>
          <button
            onClick={() => {
              console.log("=== OPPONENT HAND DEBUG ===");
              console.log(`Hand size: ${opponentState.hand.length}`);
              console.log("Opponent state:", opponentState);
            }}
            className="w-full bg-red-600 hover:bg-red-500 text-white text-xs px-2 py-1 rounded"
          >
            Log Opponent
          </button>
        </div>
      </div>

      {/* Center Arena */}
      <div className="flex-1 flex items-center justify-center">
        {/* Square Arena Container */}
        <div className="relative aspect-square h-full max-h-screen max-w-[100vh] flex flex-col">
          {/* Opponent Area (Red Theme) */}
          <div className="flex-1 bg-gradient-to-b from-red-950 to-red-900/50 p-4 flex flex-col relative">
            <OpponentArea state={opponentState} onHover={handleCardHover} />
            {/* Turn Marker */}
            <div className="absolute top-2 left-2">
              <div
                className={`px-3 py-1 rounded-full text-sm font-bold ${
                  !isMyTurn
                    ? "bg-red-500 text-white animate-pulse"
                    : "bg-gray-700 text-gray-400"
                }`}
              >
                {!isMyTurn ? "1st" : "2nd"}
              </div>
            </div>
          </div>

          {/* Divider with VS */}
          <div className="relative h-2 bg-gradient-to-r from-blue-500 via-purple-500 to-red-500 flex-shrink-0">
            {/* VS Badge - centered on divider */}
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10">
              <div className="bg-black border-2 border-purple-500 rounded-lg px-4 py-1">
                <span className="text-purple-400 font-bold text-sm">VS</span>
              </div>
            </div>
          </div>

          {/* Player Area (Blue Theme) */}
          <div className="flex-1 bg-gradient-to-t from-blue-950 to-blue-900/50 p-4 flex flex-col relative">
            <PlayerArea
              state={myState}
              onHover={handleCardHover}
              showPickButtons={showPickButtons}
              validCardIds={
                actionRequired?.action === "select_active_digimon"
                  ? validCardIds
                  : actionRequired?.action === "select_dp_card"
                  ? actionRequired.validCardIds || []
                  : actionRequired?.action === "confirm_digivolve"
                  ? actionRequired.validCardIds || []
                  : actionRequired?.action === "select_support_card"
                  ? actionRequired.validCardIds || []
                  : []
              }
              onPickCard={selectActiveDigimon}
              showDPPickButtons={actionRequired?.action === "select_dp_card" && isMyTurn}
              onPickDPCard={selectDPCard}
              showDigivolvePickButtons={actionRequired?.action === "confirm_digivolve" && isMyTurn}
              onPickDigivolveCard={sendDigivolveDecision}
              showSupportPickButtons={actionRequired?.action === "select_support_card" && isMyTurn}
              onPickSupportCard={selectSupportCard}
            />
            {/* Turn Marker */}
            <div className="absolute bottom-2 left-2">
              <div
                className={`px-3 py-1 rounded-full text-sm font-bold ${
                  isMyTurn
                    ? "bg-blue-500 text-white animate-pulse"
                    : "bg-gray-700 text-gray-400"
                }`}
              >
                {isMyTurn ? "1st" : "2nd"}
              </div>
            </div>
          </div>

          {/* Back Button */}
          <button
            onClick={() => navigate(`/lobbies/${playerId}`)}
            className="absolute top-2 right-2 bg-black/50 hover:bg-black/70 text-white px-3 py-1 rounded text-sm z-20"
          >
            Leave Battle
          </button>
        </div>
      </div>

      {/* Right Panel - Player Info */}
      <div className="w-48 bg-gray-900 border-l border-gray-700 p-3 flex flex-col">
        <div className="text-blue-400 font-bold text-sm mb-2">You: {myState.playerName}</div>
        <div className="text-blue-300/50 text-xs mb-4">
          Deck: {myState.deck.length} | Hand: {myState.hand.length}
        </div>
        <div className="text-red-400 font-bold text-sm mb-2">
          Opponent: {opponentState.playerName}
        </div>
        <div className="text-red-300/50 text-xs">
          Deck: {opponentState.deck.length} | Hand: {opponentState.hand.length}
        </div>
      </div>

      {/* Card Hover Tooltip */}
      {hoveredCard && <CardTooltip card={hoveredCard} x={hoverPos.x} y={hoverPos.y} />}



      {/* Armor Digivolve Dialog */}
      {actionRequired?.action === "confirm_armor_digivolve" && isMyTurn && actionRequired.armorCard && myActiveDigimon && (
        <ArmorDigivolveDialog
          activeDigimon={myActiveDigimon}
          armorCard={actionRequired.armorCard}
          onAccept={() => sendArmorDigivolveDecision(true)}
          onDecline={() => sendArmorDigivolveDecision(false)}
        />
      )}

      {/* Mulligan Confirmation - Simple Top Popup */}
      {actionRequired?.action === "confirm_hand" && isMyTurn && (
        <div className="fixed top-[40%] -translate-y-1/2 left-1/2 -translate-x-1/2 bg-gray-900 border-2 border-green-600 rounded-lg px-6 py-4 shadow-2xl z-50">
          <div className="flex items-center gap-4">
            <span className="text-white font-bold">Keep this hand?</span>
            <button
              onClick={() => sendMulliganDecision(true)}
              className="bg-green-600 hover:bg-green-500 text-white px-5 py-2 rounded-lg font-bold text-sm transition-colors"
            >
              Continue
            </button>
            <button
              onClick={() => sendMulliganDecision(false)}
              disabled={!actionRequired?.canRedraw}
              className={`bg-red-600 hover:bg-red-500 text-white px-5 py-2 rounded-lg font-bold text-sm transition-colors ${
                !actionRequired?.canRedraw && "opacity-50 cursor-not-allowed"
              }`}
            >
              Redraw
            </button>
          </div>
        </div>
      )}

      {/* End Preparation Confirmation - Simple Top Popup */}
      {actionRequired?.action === "confirm_end_preparation" && isMyTurn && (
        <div className="fixed top-[40%] -translate-y-1/2 left-1/2 -translate-x-1/2 bg-gray-900 border-2 border-blue-600 rounded-lg px-6 py-4 shadow-2xl z-50">
          <div className="flex items-center gap-4">
            <span className="text-white font-bold">End Preparation Phase?</span>
            <button
              onClick={() => sendEndPreparationDecision(true)}
              className="bg-green-600 hover:bg-green-500 text-white px-5 py-2 rounded-lg font-bold text-sm transition-colors"
            >
              Confirm
            </button>
            <button
              onClick={() => sendEndPreparationDecision(false)}
              className="bg-red-600 hover:bg-red-500 text-white px-5 py-2 rounded-lg font-bold text-sm transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Attack Selection Dialog */}
      {actionRequired?.action === "select_attack" && myActiveDigimon && (
        <AttackSelectionDialog
          activeDigimon={myActiveDigimon}
          onSelectAttack={selectAttack}
        />
      )}

      {/* Waiting after Attack Selection */}
      {battleState.phase === "select_attack" && !actionRequired && (
        <div className="fixed top-[40%] -translate-y-1/2 left-1/2 -translate-x-1/2 bg-gray-900 border-2 border-yellow-600 rounded-lg px-6 py-4 shadow-2xl z-50">
          <div className="flex items-center gap-4">
            <span className="text-white font-bold">Waiting for opponent to select attack...</span>
            <div className="flex gap-1">
              <div className="w-2 h-2 bg-yellow-500 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
              <div className="w-2 h-2 bg-yellow-500 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
              <div className="w-2 h-2 bg-yellow-500 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
            </div>
          </div>
        </div>
      )}

      {/* Waiting for Support Selection */}
      {battleState.phase === "select_support" && !actionRequired && (
        <div className="fixed top-[40%] -translate-y-1/2 left-1/2 -translate-x-1/2 bg-gray-900 border-2 border-orange-600 rounded-lg px-6 py-4 shadow-2xl z-50">
          <div className="flex items-center gap-4">
            <span className="text-white font-bold">Waiting for opponent to select support...</span>
            <div className="flex gap-1">
              <div className="w-2 h-2 bg-orange-500 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
              <div className="w-2 h-2 bg-orange-500 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
              <div className="w-2 h-2 bg-orange-500 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
            </div>
          </div>
        </div>
      )}

      {/* Select Support Card Instruction */}
      {actionRequired?.action === "select_support_card" && isMyTurn && (
        <div className="fixed top-[40%] -translate-y-1/2 left-1/2 -translate-x-1/2 bg-gray-900 border-2 border-orange-600 rounded-lg px-6 py-4 shadow-2xl z-50">
          <div className="flex items-center gap-4">
            <span className="text-white font-bold">Select a Support card from your hand or Deck pile</span>
            <button
              onClick={() => selectSupportCard(null, "hand")}
              className="bg-gray-600 hover:bg-gray-500 text-white px-5 py-2 rounded-lg font-bold text-sm transition-colors"
            >
              Skip
            </button>
          </div>
        </div>
      )}

      {/* Support Confirmation - Simple Top Popup */}
      {actionRequired?.action === "confirm_support" && isMyTurn && myState.pendingSupportCard && (
        <div className="fixed top-[40%] -translate-y-1/2 left-1/2 -translate-x-1/2 bg-gray-900 border-2 border-green-600 rounded-lg px-6 py-4 shadow-2xl z-50">
          <div className="flex items-center gap-4">
            {myState.pendingSupportSource === "deck" ? (
              <>
                <img src={cardBackImg} alt="Unknown Card" className="w-12 h-16 rounded" />
                <span className="text-white font-bold">Use ??? as support?</span>
              </>
            ) : (
              <span className="text-white font-bold">
                Use {myState.pendingSupportCard.name} as support?
              </span>
            )}
            <button
              onClick={() => confirmSupportDecision(true)}
              className="bg-green-600 hover:bg-green-500 text-white px-5 py-2 rounded-lg font-bold text-sm transition-colors"
            >
              Start Battle
            </button>
            <button
              onClick={() => confirmSupportDecision(false)}
              className="bg-red-600 hover:bg-red-500 text-white px-5 py-2 rounded-lg font-bold text-sm transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Digivolve Dialog - DISABLED: Now using inline PICK buttons instead */}
      {/* {actionRequired?.action === "confirm_digivolve" && isMyTurn && (
        <DigivolveDialog
          activeDigimon={myState.activeDigimon!}
          validCards={actionRequired.validCards || []}
          currentDP={myState.dpTotal}
          onSelect={(cardId) => sendDigivolveDecision(cardId)}
          onSkip={() => sendDigivolveDecision(null)}
        />
      )} */}

      {/* Select Active Digimon Instruction */}
      {showPickButtons && (
        <div className="fixed top-[40%] -translate-y-1/2 left-1/2 -translate-x-1/2 bg-gray-900 border-2 border-blue-600 rounded-lg px-6 py-4 shadow-2xl z-50">
          <div className="flex items-center gap-4">
            <span className="text-white font-bold">Select a Digimon to be your Active Digimon</span>
          </div>
        </div>
      )}

      {/* Select DP Digimon Instruction */}
      {actionRequired?.action === "select_dp_card" && isMyTurn && (
        <div className="fixed top-[40%] -translate-y-1/2 left-1/2 -translate-x-1/2 bg-gray-900 border-2 border-purple-600 rounded-lg px-6 py-4 shadow-2xl z-50">
          <div className="flex items-center gap-4">
            <span className="text-white font-bold">Select a Digimon to add to your DP pile</span>
            <button
              onClick={() => selectDPCard(null)}
              className="bg-gray-600 hover:bg-gray-500 text-white px-5 py-2 rounded-lg font-bold text-sm transition-colors"
            >
              Skip
            </button>
          </div>
        </div>
      )}

      {/* Select Digivolve Target Instruction */}
      {actionRequired?.action === "confirm_digivolve" && isMyTurn && myActiveDigimon && (
        <div className="fixed top-[40%] -translate-y-1/2 left-1/2 -translate-x-1/2 bg-gray-900 border-2 border-green-600 rounded-lg px-6 py-4 shadow-2xl z-50">
          <div className="flex items-center gap-4">
            <span className="text-white font-bold">
              Digivolve {myActiveDigimon.name}? (DP: {myState.dpTotal}) - Select a Digimon
            </span>
            <button
              onClick={() => sendDigivolveDecision(null)}
              className="bg-gray-600 hover:bg-gray-500 text-white px-5 py-2 rounded-lg font-bold text-sm transition-colors"
            >
              Skip
            </button>
          </div>
        </div>
      )}

      {/* Waiting for Opponent Setup Overlay */}
      {myState.setupComplete &&
        !opponentState.setupComplete &&
        ["draw", "mulligan", "select_active"].includes(battleState.phase) && (
          <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-30 pointer-events-none">
            <div className="bg-gray-900 border border-gray-600 rounded-xl p-8 text-center">
              <div className="text-2xl font-bold text-white mb-4">
                Waiting for opponent...
              </div>
              <div className="text-gray-400 mb-4">
                {opponentState.playerName} is completing their setup
              </div>
              <div className="flex justify-center gap-2">
                <div className="w-3 h-3 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                <div className="w-3 h-3 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                <div className="w-3 h-3 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
              </div>
            </div>
          </div>
        )}

      {/* Battle Phase Started Banner */}
      {battleState.phase === "battle" && (
        <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-40 pointer-events-none animate-pulse">
          <div className="bg-gradient-to-r from-blue-600 via-purple-600 to-red-600 text-white px-8 py-4 rounded-lg shadow-2xl text-3xl font-bold">
            BATTLE!
          </div>
        </div>
      )}
    </div>
  );
}



/**
 * Armor Digivolve Dialog - Ask player if they want to digivolve to their armor partner
 */
interface ArmorDigivolveDialogProps {
  activeDigimon: BattleCard;
  armorCard: BattleCard;
  onAccept: () => void;
  onDecline: () => void;
}

function ArmorDigivolveDialog({ activeDigimon, armorCard, onAccept, onDecline }: ArmorDigivolveDialogProps) {
  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50">
      <div className="bg-gray-900 border border-purple-600 rounded-xl p-6 max-w-xl w-full mx-4">
        <h2 className="text-2xl font-bold text-purple-400 text-center mb-4">
          Armor Digivolve?
        </h2>

        <p className="text-gray-300 text-center mb-6">
          Your partner can Armor Digivolve! Do you want to transform your active Digimon?
        </p>

        {/* Card Comparison */}
        <div className="flex justify-center items-center gap-6 mb-6">
          <div className="text-center">
            <div className="text-blue-400 text-sm mb-2">Current</div>
            <div className="w-28 h-40">
              <CardFrame card={battleCardToCard(activeDigimon)} className="w-full h-full" />
            </div>
            <div className="text-white font-bold mt-2">{activeDigimon.name}</div>
          </div>

          <div className="text-purple-400 text-3xl">→</div>

          <div className="text-center">
            <div className="text-purple-400 text-sm mb-2">Armor Form</div>
            <div className="w-28 h-40 ring-2 ring-purple-500 rounded-lg">
              <CardFrame card={battleCardToCard(armorCard)} className="w-full h-full" />
            </div>
            <div className="text-white font-bold mt-2">{armorCard.name}</div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex justify-center gap-4">
          <button
            onClick={onAccept}
            className="bg-purple-600 hover:bg-purple-500 text-white px-8 py-3 rounded-lg font-bold text-lg transition-colors"
          >
            Yes, Armor Digivolve!
          </button>
          <button
            onClick={onDecline}
            className="bg-gray-700 hover:bg-gray-600 text-white px-8 py-3 rounded-lg font-bold text-lg transition-colors"
          >
            No, Skip
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Attack Selection Dialog - Show active Digimon's attacks
 */
interface AttackSelectionDialogProps {
  activeDigimon: BattleCard;
  onSelectAttack: (attack: "c" | "t" | "x") => void;
}

function AttackSelectionDialog({ activeDigimon, onSelectAttack }: AttackSelectionDialogProps) {
  const attacks = [
    {
      type: "c" as const,
      label: "Circle",
      name: activeDigimon.cAttack,
      power: activeDigimon.cPow,
      color: "from-blue-600 to-blue-800",
      hoverColor: "hover:from-blue-500 hover:to-blue-700",
    },
    {
      type: "t" as const,
      label: "Triangle",
      name: activeDigimon.tAttack,
      power: activeDigimon.tPow,
      color: "from-green-600 to-green-800",
      hoverColor: "hover:from-green-500 hover:to-green-700",
    },
    {
      type: "x" as const,
      label: "Cross",
      name: activeDigimon.xAttack,
      power: activeDigimon.xPow,
      color: "from-red-600 to-red-800",
      hoverColor: "hover:from-red-500 hover:to-red-700",
      effect: activeDigimon.xEffect,
      effectSpeed: activeDigimon.xEffectSpeed,
    },
  ];

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50">
      <div className="bg-gray-900 border border-yellow-600 rounded-xl p-6 max-w-2xl w-full mx-4">
        <h2 className="text-2xl font-bold text-yellow-400 text-center mb-2">
          Select Your Attack!
        </h2>

        <p className="text-gray-300 text-center mb-6">
          {activeDigimon.name} - Choose your attack
        </p>

        {/* Attack Options */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {attacks.map((attack) => (
            <button
              key={attack.type}
              onClick={() => onSelectAttack(attack.type)}
              className={`bg-gradient-to-br ${attack.color} ${attack.hoverColor} p-4 rounded-lg border-2 border-white/20 transition-all hover:scale-105 hover:border-white/40`}
            >
              <div className="text-white font-bold text-xl mb-2">{attack.label}</div>
              <div className="text-white/90 text-sm mb-1">{attack.name || "-"}</div>
              <div className="text-white font-bold text-3xl mb-2">{attack.power}</div>
              {attack.effect && (
                <div className="mt-2 pt-2 border-t border-white/20">
                  <div className="text-yellow-300 text-xs font-bold mb-1">X Effect:</div>
                  <div className="text-white/80 text-xs line-clamp-2">{attack.effect}</div>
                  <div className="text-white/60 text-xs mt-1">Speed: {attack.effectSpeed}</div>
                </div>
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Card tooltip component - shows card details on hover
 */
function CardTooltip({ card, x, y }: { card: Card; x: number; y: number }) {
  // Position tooltip to the right of cursor, or left if near right edge
  const tooltipX = x + 20;
  const tooltipY = Math.max(10, y - 200);

  return (
    <div
      className="fixed z-50 bg-gray-900 border border-gray-600 rounded-lg p-3 shadow-xl pointer-events-none"
      style={{ left: tooltipX, top: tooltipY, minWidth: 400 }}
    >
      <div className="flex gap-3">
        {/* Card image */}
        <div className="w-20 h-28 flex-shrink-0">
          <CardFrame card={card} className="w-full h-full" />
        </div>

        {/* Card details */}
        <div className="flex-1 min-w-0">
          <div className="font-bold text-white text-sm truncate">{card.name}</div>

          {card.type === "digimon" ? (
            <>
              <div className="grid grid-cols-3 gap-1 mt-2 text-xs">
                <div className="text-center">
                  <div className="text-red-400 font-bold">{card.hp}</div>
                  <div className="text-gray-500">HP</div>
                </div>
                <div className="text-center">
                  <div className="text-purple-400 font-bold">{card.dpr}</div>
                  <div className="text-gray-500">DPR</div>
                </div>
                <div className="text-center">
                  <div className="text-green-400 font-bold">{card.dpb}</div>
                  <div className="text-gray-500">DPB</div>
                </div>
              </div>
              <div className="mt-2 text-xs space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-yellow-400">O</span>
                  <span className="text-gray-300 flex-1">{card.cAttack || "-"}</span>
                  <span className="text-white font-bold">{card.cPow}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-yellow-400">T</span>
                  <span className="text-gray-300 flex-1">{card.tAttack || "-"}</span>
                  <span className="text-white font-bold">{card.tPow}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-yellow-400">X</span>
                  <span className="text-gray-300 flex-1">
                    {card.xAttack || "-"}
                    {card.xEffect && <span className="text-gray-500"> ({card.xEffect})</span>}
                  </span>
                  <span className="text-white font-bold">{card.xPow}</span>
                </div>
              </div>
            </>
          ) : (
            <div className="mt-2 text-xs text-gray-300">
              <div className="text-purple-400 font-medium">Option Card</div>
            </div>
          )}
        </div>
      </div>

      {/* Support effect - Full width below */}
      {card.support && (
        <div className="mt-3 pt-3 border-t border-gray-700">
          <div className="text-orange-400 font-medium text-xs mb-1">Support Effect:</div>
          <div className="text-gray-300 text-xs line-clamp-3">{card.support}</div>
        </div>
      )}
    </div>
  );
}

/**
 * Opponent's area (top, red themed, mirrored layout)
 */
interface OpponentAreaProps {
  state: PlayerBattleState;
  onHover: (card: Card | null, e?: React.MouseEvent) => void;
}

function OpponentArea({ state, onHover }: OpponentAreaProps) {
  const handCards = state.hand;
  const deckCount = state.deck.length;
  const trashCount = state.trash.length;
  const topTrashCard = state.trash.length > 0 ? state.trash[state.trash.length - 1] : null;
  const activeDigimon = state.activeDigimon.length > 0 ? state.activeDigimon[state.activeDigimon.length - 1] : null;

  return (
    <div className="flex-1 flex flex-col relative">
      {/* Row 1: Opponent Hand (reversed order) - top */}
      <div className="flex justify-center gap-2">
        {[0, 1, 2, 3, 4].map((i) => (
          <CardSlot
            key={`2H${i}`}
            label={`H${i + 1}`}
            type="hand"
            isOpponent
            faceDown
            hasCard={i < handCards.length}
          />
        ))}
      </div>

      {/* Spacer to push field to bottom */}
      <div className="flex-1" />

      {/* Field Row: Support - Active (centered) - DP */}
      <div className="flex items-center justify-center mb-2">
        <div className="flex-1 flex justify-end pr-3">
          <CardSlot
            label="Support"
            type="support"
            isOpponent
            faceDown={state.supportFaceDown}
            battleCard={state.support}
            hasCard={state.support !== null}
            onHover={onHover}
          />
        </div>
        <CardSlot
          label="Active"
          type="active"
          isOpponent
          highlighted
          battleCard={activeDigimon}
          onHover={onHover}
        />
        <div className="flex-1 flex justify-start pl-3">
          <DPPileDisplay dpPile={state.dpPile} dpTotal={state.dpTotal} isOpponent onHover={onHover} />
        </div>
      </div>

      {/* Deck & Trash stacked on right side */}
      <div className="absolute top-10 right-4 flex flex-col gap-2">
        <CardSlot label="Deck" type="deck" isOpponent showCount={deckCount} />
        <CardSlot label="Trash" type="trash" isOpponent showCount={trashCount} battleCard={topTrashCard} onHover={onHover} />
      </div>
    </div>
  );
}

/**
 * Player's area (bottom, blue themed)
 */
interface PlayerAreaProps {
  state: PlayerBattleState;
  onHover: (card: Card | null, e?: React.MouseEvent) => void;
  showPickButtons?: boolean;
  validCardIds?: string[];
  onPickCard?: (cardId: string) => void;
  showDPPickButtons?: boolean;
  onPickDPCard?: (cardId: string | null) => void;
  showDigivolvePickButtons?: boolean;
  onPickDigivolveCard?: (cardId: string | null) => void;
  showSupportPickButtons?: boolean;
  onPickSupportCard?: (cardId: string | null, source: "hand" | "deck") => void;
}

/**
 * DP Pile Display Component
 * Shows stacked cards, expands on hover to show all cards
 */
function DPPileDisplay({
  dpPile,
  dpTotal,
  isOpponent = false,
  onHover,
}: {
  dpPile: BattleCard[];
  dpTotal: number;
  isOpponent?: boolean;
  onHover?: (card: Card | null, e?: React.MouseEvent) => void;
}) {
  const [isHovered, setIsHovered] = useState(false);

  if (dpPile.length === 0) {
    return <CardSlot label="DP" type="dp" isOpponent={isOpponent} showCount={0} dpTotal={dpTotal} />;
  }

  return (
    <div
      className="relative w-24 h-36"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => {
        setIsHovered(false);
        onHover && onHover(null);
      }}
    >
      {!isHovered ? (
        // Stacked view
        <div className="relative w-full h-full">
          {dpPile.map((card, index) => (
            <div
              key={`dp-${card.id}-${index}`}
              className="absolute"
              style={{
                left: `${index * 3}px`,
                top: `${index * 3}px`,
                zIndex: index,
              }}
            >
              <CardFrame card={battleCardToCard(card)} className="w-24 h-36" />
            </div>
          ))}
          {/* Info badges */}
          <div className="absolute -bottom-2 -right-2 flex gap-1 z-50">
            {/* Card count */}
            <div className="w-8 h-8 text-xs rounded-full bg-blue-600 flex items-center justify-center font-bold text-white border-2 border-black">
              {dpPile.length}
            </div>
            {/* DP Total */}
            <div className="w-10 h-10 text-sm rounded-full bg-purple-600 flex items-center justify-center font-bold text-white border-2 border-black">
              {dpTotal}
            </div>
          </div>
        </div>
      ) : (
        // Expanded view - show all cards
        <div className="absolute left-0 top-0 z-50 flex gap-2 p-2 bg-black/90 rounded-lg border-2 border-purple-500 shadow-2xl">
          {dpPile.map((card, index) => (
            <div
              key={`dp-expanded-${card.id}-${index}`}
              className="transition-transform hover:scale-110"
              onMouseEnter={(e) => onHover && onHover(battleCardToCard(card), e)}
              onMouseMove={(e) => onHover && onHover(battleCardToCard(card), e)}
            >
              <CardFrame card={battleCardToCard(card)} className="w-20 h-28" />
            </div>
          ))}
          {/* Info overlay */}
          <div className="absolute -top-8 left-0 right-0 flex justify-center gap-2">
            <div className="px-2 py-1 bg-blue-600 rounded-full text-xs font-bold text-white border border-black">
              Cards: {dpPile.length}
            </div>
            <div className="px-2 py-1 bg-purple-600 rounded-full text-xs font-bold text-white border border-black">
              DP: {dpTotal}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PlayerArea({
  state,
  onHover,
  showPickButtons = false,
  validCardIds = [],
  onPickCard,
  showDPPickButtons = false,
  onPickDPCard,
  showDigivolvePickButtons = false,
  onPickDigivolveCard,
  showSupportPickButtons = false,
  onPickSupportCard,
}: PlayerAreaProps) {
  const handCards = state.hand;
  const deckCount = state.deck.length;
  const trashCount = state.trash.length;
  const topTrashCard = state.trash.length > 0 ? state.trash[state.trash.length - 1] : null;
  const activeDigimon = state.activeDigimon.length > 0 ? state.activeDigimon[state.activeDigimon.length - 1] : null;

  return (
    <div className="flex-1 flex flex-col relative">
      {/* Field Row: DP - Active (centered) - Support */}
      <div className="flex items-center justify-center mt-2">
        <div className="flex-1 flex justify-end pr-3">
          <DPPileDisplay dpPile={state.dpPile} dpTotal={state.dpTotal} onHover={onHover} />
        </div>
        <CardSlot
          label="Active"
          type="active"
          highlighted
          battleCard={activeDigimon}
          onHover={onHover}
        />
        <div className="flex-1 flex justify-start pl-3">
          <CardSlot
            label="Support"
            type="support"
            battleCard={state.support || state.pendingSupportCard}
            faceDown={state.pendingSupportSource === "deck"}
            onHover={onHover}
          />
        </div>
      </div>



      {/* Spacer to push Hand to bottom */}
      <div className="flex-1" />

      {/* Row 2: Player Hand - bottom */}
      <div className="flex justify-center gap-2">
        {[0, 1, 2, 3, 4].map((i) => {
          const card = handCards[i];
          const canPickActive = card && showPickButtons && validCardIds.includes(card.id);
          const canPickDP = card && showDPPickButtons && validCardIds.includes(card.id);
          const canPickDigivolve = card && showDigivolvePickButtons && validCardIds.includes(card.id);
          const canPickSupport = card && showSupportPickButtons && validCardIds.includes(card.id);

          return (
            <CardSlot
              key={`1H${i}`}
              label={`H${i + 1}`}
              type="hand"
              battleCard={card}
              hasCard={i < handCards.length}
              onHover={onHover}
              showPickButton={canPickActive || canPickDP || canPickDigivolve || canPickSupport}
              onPick={
                canPickActive && onPickCard
                  ? () => onPickCard(card.id)
                  : canPickDP && onPickDPCard
                  ? () => onPickDPCard(card.id)
                  : canPickDigivolve && onPickDigivolveCard
                  ? () => onPickDigivolveCard(card.id)
                  : canPickSupport && onPickSupportCard
                  ? () => onPickSupportCard(card.id, "hand")
                  : undefined
              }
            />
          );
        })}
      </div>

      {/* Trash & Deck stacked on left side (Trash on top) */}
      <div className="absolute bottom-10 left-4 flex flex-col gap-2">
        <CardSlot label="Trash" type="trash" showCount={trashCount} battleCard={topTrashCard} onHover={onHover} />
        <CardSlot
          label="Deck"
          type="deck"
          showCount={deckCount}
          showPickButton={showSupportPickButtons && deckCount > 0}
          onPick={showSupportPickButtons && deckCount > 0 && onPickSupportCard ? () => onPickSupportCard("deck-top", "deck") : undefined}
        />
      </div>
    </div>
  );
}

/**
 * Card slot component - represents a position on the battlefield
 */
interface CardSlotProps {
  label: string;
  type: "hand" | "deck" | "trash" | "active" | "support" | "dp";
  isOpponent?: boolean;
  faceDown?: boolean;
  highlighted?: boolean;
  showCount?: number;
  dpTotal?: number;
  battleCard?: BattleCard | null;
  hasCard?: boolean;
  onHover?: (card: Card | null, e?: React.MouseEvent) => void;
  showPickButton?: boolean;
  onPick?: () => void;
}

function CardSlot({
  label,
  type,
  isOpponent = false,
  faceDown = false,
  highlighted = false,
  showCount,
  dpTotal,
  battleCard,
  hasCard = false,
  onHover,
  showPickButton = false,
  onPick,
}: CardSlotProps) {
  const baseSize = "w-24 h-36";

  const getBgColor = () => {
    if (faceDown) return "bg-gradient-to-br from-gray-700 to-gray-800";

    switch (type) {
      case "hand":
        return isOpponent
          ? "bg-red-900/30 border-red-700/50"
          : "bg-blue-900/30 border-blue-700/50";
      case "deck":
        return "bg-gradient-to-br from-amber-900 to-amber-950 border-amber-700";
      case "trash":
        return "bg-gray-800/50 border-gray-600";
      case "active":
        return isOpponent
          ? "bg-red-800/40 border-red-500"
          : "bg-blue-800/40 border-blue-500";
      case "support":
        return isOpponent
          ? "bg-red-900/30 border-red-600/50"
          : "bg-blue-900/30 border-blue-600/50";
      case "dp":
        return "bg-purple-900/40 border-purple-600";
      default:
        return "bg-gray-800 border-gray-600";
    }
  };

  const getHighlightClass = () => {
    if (!highlighted) return "";
    return isOpponent
      ? "ring-2 ring-red-400 shadow-lg shadow-red-500/30"
      : "ring-2 ring-blue-400 shadow-lg shadow-blue-500/30";
  };

  const handleMouseEnter = (e: React.MouseEvent) => {
    if (battleCard && onHover) {
      onHover(battleCardToCard(battleCard), e);
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (battleCard && onHover) {
      onHover(battleCardToCard(battleCard), e);
    }
  };

  const handleMouseLeave = () => {
    if (onHover) {
      onHover(null);
    }
  };

  // Use CardFrame for face-up cards
  if (!faceDown && battleCard) {
    return (
      <div className={`${baseSize} ${getHighlightClass()} rounded-lg relative`}>
        <CardFrame
          card={battleCardToCard(battleCard)}
          className="w-full h-full"
          onMouseEnter={handleMouseEnter}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
        />
        {/* Pick Button */}
        {showPickButton && (
          <button
            onClick={onPick}
            className="absolute -top-3 left-1/2 -translate-x-1/2 bg-green-500 hover:bg-green-400 text-white px-3 py-1 rounded-full text-xs font-bold shadow-lg z-20 animate-bounce"
          >
            PICK
          </button>
        )}
        {/* Count badge */}
        {showCount !== undefined && type !== "dp" && (
          <div
            className={`
            absolute -bottom-2 -right-2
            w-7 h-7 text-sm
            rounded-full
            ${isOpponent ? "bg-red-600" : "bg-blue-600"}
            flex items-center justify-center
            font-bold text-white
            border-2 border-black
            z-10
          `}
          >
            {showCount}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`
        ${baseSize}
        ${getBgColor()}
        ${getHighlightClass()}
        border-2 rounded-lg
        flex flex-col items-center justify-center
        transition-all duration-200
        hover:scale-105 hover:brightness-110
        cursor-pointer
        relative
      `}
    >
      {/* Card back image for deck */}
      {type === "deck" && (
        <img
          src={cardBackImg}
          alt="Deck"
          className="absolute inset-0 w-full h-full object-cover rounded-lg"
        />
      )}

      {/* Face-down card (opponent's hand with card or pending support from deck) */}
      {faceDown && (hasCard || battleCard) && type !== "deck" && (
        <img
          src={cardBackImg}
          alt="Card"
          className="absolute inset-0 w-full h-full object-cover rounded-lg"
        />
      )}

      {/* Card back pattern for empty face-down slots */}
      {faceDown && !hasCard && type !== "deck" && (
        <div className="absolute inset-2 border border-gray-600 rounded opacity-50">
          <div className="w-full h-full bg-gradient-to-br from-gray-600/20 to-transparent" />
        </div>
      )}

      {/* Label for empty slots */}
      {type !== "deck" && !battleCard && !hasCard && type !== "dp" && (
        <span
          className={`text-sm font-medium ${isOpponent ? "text-red-300/70" : "text-blue-300/70"}`}
        >
          {label}
        </span>
      )}

      {/* DP Pile info - shows count and total */}
      {type === "dp" && (
        <div className="flex flex-col items-center gap-1">
          <div className={`text-lg font-bold ${isOpponent ? "text-red-300" : "text-blue-300"}`}>
            {dpTotal ?? 0}
          </div>
          <div className={`text-xs ${isOpponent ? "text-red-400/70" : "text-blue-400/70"}`}>DP</div>
          <div
            className={`
            w-6 h-6 text-xs
            rounded-full
            ${isOpponent ? "bg-red-600" : "bg-blue-600"}
            flex items-center justify-center
            font-bold text-white
          `}
          >
            {showCount ?? 0}
          </div>
        </div>
      )}

      {/* Count badge for non-DP cards */}
      {showCount !== undefined && type !== "dp" && (
        <div
          className={`
          absolute -bottom-2 -right-2
          w-7 h-7 text-sm
          rounded-full
          ${isOpponent ? "bg-red-600" : "bg-blue-600"}
          flex items-center justify-center
          font-bold text-white
          border-2 border-black
        `}
        >
          {showCount}
        </div>
      )}

      {/* Pick Button for empty slots (like deck pile) */}
      {showPickButton && onPick && (
        <button
          onClick={onPick}
          className="absolute -top-3 left-1/2 -translate-x-1/2 bg-green-500 hover:bg-green-400 text-white px-3 py-1 rounded-full text-xs font-bold shadow-lg z-20 animate-bounce"
        >
          PICK
        </button>
      )}
    </div>
  );
}
