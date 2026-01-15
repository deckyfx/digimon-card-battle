import { useBattleBoardStore } from "../store/battleBoardStore";
import { BattleBoardEventBus } from "../eventBuses/BattleBoardEventBus";
import { cardData } from "../loaders/cardData";
import { useState } from "react";

/**
 * Debug Panel for BattleBoard
 * Displays current game state and provides controls for testing
 */
export function BattleBoardDebugPanel() {
  const {
    infoTop,
    infoBottom,
    opponentInfo1,
    opponentInfo2,
    playerInfo1,
    playerInfo2,
    playerSupportVisible,
    opponentSupportVisible,
    zonesVisible,
  } = useBattleBoardStore();

  // Track which hand position to draw to next (cycles 0-3)
  const [playerDrawIndex, setPlayerDrawIndex] = useState(0);
  const [opponentDrawIndex, setOpponentDrawIndex] = useState(0);

  // Track which hand position to trash next (cycles 0-3)
  const [playerTrashIndex, setPlayerTrashIndex] = useState(0);
  const [opponentTrashIndex, setOpponentTrashIndex] = useState(0);

  // Track which hand position to move to DP next (cycles 0-3)
  const [playerDPIndex, setPlayerDPIndex] = useState(0);
  const [opponentDPIndex, setOpponentDPIndex] = useState(0);

  // Track which hand position to move to support next (cycles 0-3)
  const [playerSupportIndex, setPlayerSupportIndex] = useState(0);
  const [opponentSupportIndex, setOpponentSupportIndex] = useState(0);

  // Track next hand target for DP → Hand (cycles 0-3)
  const [playerDPToHandIndex, setPlayerDPToHandIndex] = useState(0);
  const [opponentDPToHandIndex, setOpponentDPToHandIndex] = useState(0);

  // Track next hand target for Support → Hand (cycles 0-3)
  const [playerSupportToHandIndex, setPlayerSupportToHandIndex] = useState(0);
  const [opponentSupportToHandIndex, setOpponentSupportToHandIndex] = useState(0);

  // Track which hand position to move to active next (cycles 0-3)
  const [playerActiveIndex, setPlayerActiveIndex] = useState(0);
  const [opponentActiveIndex, setOpponentActiveIndex] = useState(0);

  // Track current turn ("player" or "opponent")
  const [currentTurn, setCurrentTurn] = useState<"player" | "opponent">("player");

  // Custom card IDs for deck population (comma-separated)
  const [playerCustomCards, setPlayerCustomCards] = useState("");
  const [opponentCustomCards, setOpponentCustomCards] = useState("");

  // Test functions
  const handleInfoChange = (field: string, value: string) => {
    switch (field) {
      case "infoTop":
        BattleBoardEventBus.emit("board:setInfoTop", value);
        break;
      case "infoBottom":
        BattleBoardEventBus.emit("board:setInfoBottom", value);
        break;
      case "opponentInfo1":
        BattleBoardEventBus.emit("board:setOpponentInfo1", value);
        break;
      case "opponentInfo2":
        BattleBoardEventBus.emit("board:setOpponentInfo2", value);
        break;
      case "playerInfo1":
        BattleBoardEventBus.emit("board:setPlayerInfo1", value);
        break;
      case "playerInfo2":
        BattleBoardEventBus.emit("board:setPlayerInfo2", value);
        break;
    }
  };

  const testPlayerTurn = () => {
    setCurrentTurn("player");
    BattleBoardEventBus.emit("board:switchTurn", "player");
  };

  const testOpponentTurn = () => {
    setCurrentTurn("opponent");
    BattleBoardEventBus.emit("board:switchTurn", "opponent");
  };

  const togglePlayerSupport = () => {
    const newPlayerSupport = !playerSupportVisible;
    BattleBoardEventBus.emit("board:setPlayerSupport", newPlayerSupport);
  };

  const toggleOpponentSupport = () => {
    const newOpponentSupport = !opponentSupportVisible;
    BattleBoardEventBus.emit("board:setOpponentSupport", newOpponentSupport);
  };

  const toggleZonesVisible = () => {
    const newZonesVisible = !zonesVisible;
    BattleBoardEventBus.emit("board:setZonesVisible", newZonesVisible);
  };

  const drawPlayerCard = () => {
    console.log(`🎲 [DebugPanel] Draw Player Card button clicked - target hand-${playerDrawIndex}`);
    // Draw to specific hand position and cycle to next (0->1->2->3->0)
    const position = `hand-${playerDrawIndex}` as "hand-0" | "hand-1" | "hand-2" | "hand-3";
    BattleBoardEventBus.emit("board:drawPlayerCardToHand", position);
    setPlayerDrawIndex((playerDrawIndex + 1) % 4); // Cycle 0-3
  };

  const drawOpponentCard = () => {
    console.log(`🎲 [DebugPanel] Draw Opponent Card button clicked - target hand-${opponentDrawIndex}`);
    // Draw to specific hand position and cycle to next (0->1->2->3->0)
    const position = `hand-${opponentDrawIndex}` as "hand-0" | "hand-1" | "hand-2" | "hand-3";
    BattleBoardEventBus.emit("board:drawOpponentCardToHand", position);
    setOpponentDrawIndex((opponentDrawIndex + 1) % 4); // Cycle 0-3
  };

  const trashPlayerHandCard = () => {
    console.log(`🗑️ [DebugPanel] Trash Player Hand Card button clicked - hand-${playerTrashIndex}`);
    // Trash the current hand position and cycle to next (0->1->2->3->0)
    const position = `hand-${playerTrashIndex}` as "hand-0" | "hand-1" | "hand-2" | "hand-3";
    BattleBoardEventBus.emit("board:trashPlayerCard", position);
    setPlayerTrashIndex((playerTrashIndex + 1) % 4); // Cycle 0-3
  };

  const trashOpponentHandCard = () => {
    console.log(`🗑️ [DebugPanel] Trash Opponent Hand Card button clicked - hand-${opponentTrashIndex}`);
    // Trash the current hand position and cycle to next (0->1->2->3->0)
    const position = `hand-${opponentTrashIndex}` as "hand-0" | "hand-1" | "hand-2" | "hand-3";
    BattleBoardEventBus.emit("board:trashOpponentCard", position);
    setOpponentTrashIndex((opponentTrashIndex + 1) % 4); // Cycle 0-3
  };

  const moveToDPPlayerCard = () => {
    console.log(`🎴 [DebugPanel] Move Player Hand to DP button clicked - hand-${playerDPIndex}`);
    // Move the current hand position to DP and cycle to next (0->1->2->3->0)
    const position = `hand-${playerDPIndex}` as "hand-0" | "hand-1" | "hand-2" | "hand-3";
    BattleBoardEventBus.emit("board:moveToDPPlayerCard", position);
    setPlayerDPIndex((playerDPIndex + 1) % 4); // Cycle 0-3
  };

  const moveToDPOpponentCard = () => {
    console.log(`🎴 [DebugPanel] Move Opponent Hand to DP button clicked - hand-${opponentDPIndex}`);
    // Move the current hand position to DP and cycle to next (0->1->2->3->0)
    const position = `hand-${opponentDPIndex}` as "hand-0" | "hand-1" | "hand-2" | "hand-3";
    BattleBoardEventBus.emit("board:moveToDPOpponentCard", position);
    setOpponentDPIndex((opponentDPIndex + 1) % 4); // Cycle 0-3
  };

  const moveDPToTrashPlayer = () => {
    console.log(`🗑️ [DebugPanel] Move Player DP to Trash button clicked`);
    BattleBoardEventBus.emit("board:moveDPToTrashPlayer", undefined);
  };

  const moveDPToTrashOpponent = () => {
    console.log(`🗑️ [DebugPanel] Move Opponent DP to Trash button clicked`);
    BattleBoardEventBus.emit("board:moveDPToTrashOpponent", undefined);
  };

  const moveTrashToDeckPlayer = () => {
    console.log(`📦 [DebugPanel] Move Player Trash to Deck button clicked`);
    BattleBoardEventBus.emit("board:moveTrashToDeckPlayer", undefined);
  };

  const moveTrashToDeckOpponent = () => {
    console.log(`📦 [DebugPanel] Move Opponent Trash to Deck button clicked`);
    BattleBoardEventBus.emit("board:moveTrashToDeckOpponent", undefined);
  };

  const moveDeckToTrashPlayer = () => {
    console.log(`🗑️ [DebugPanel] Move Player Deck to Trash button clicked`);
    BattleBoardEventBus.emit("board:moveDeckToTrashPlayer", undefined);
  };

  const moveDeckToTrashOpponent = () => {
    console.log(`🗑️ [DebugPanel] Move Opponent Deck to Trash button clicked`);
    BattleBoardEventBus.emit("board:moveDeckToTrashOpponent", undefined);
  };

  const moveDPToHandPlayer = () => {
    console.log(`🎴 [DebugPanel] Move Player DP to Hand button clicked - target hand-${playerDPToHandIndex}`);
    BattleBoardEventBus.emit("board:moveDPToHandPlayer", undefined);
    setPlayerDPToHandIndex((playerDPToHandIndex + 1) % 4); // Cycle 0-3
  };

  const moveDPToHandOpponent = () => {
    console.log(`🎴 [DebugPanel] Move Opponent DP to Hand button clicked - target hand-${opponentDPToHandIndex}`);
    BattleBoardEventBus.emit("board:moveDPToHandOpponent", undefined);
    setOpponentDPToHandIndex((opponentDPToHandIndex + 1) % 4); // Cycle 0-3
  };

  const moveHandToSupportPlayer = () => {
    console.log(`🛡️ [DebugPanel] Move Player Hand to Support button clicked - hand-${playerSupportIndex}`);
    // Move the current hand position to support and cycle to next (0->1->2->3->0)
    const position = `hand-${playerSupportIndex}` as "hand-0" | "hand-1" | "hand-2" | "hand-3";
    BattleBoardEventBus.emit("board:moveHandToSupportPlayer", position);
    setPlayerSupportIndex((playerSupportIndex + 1) % 4); // Cycle 0-3
  };

  const moveHandToSupportOpponent = () => {
    console.log(`🛡️ [DebugPanel] Move Opponent Hand to Support button clicked - hand-${opponentSupportIndex}`);
    // Move the current hand position to support and cycle to next (0->1->2->3->0)
    const position = `hand-${opponentSupportIndex}` as "hand-0" | "hand-1" | "hand-2" | "hand-3";
    BattleBoardEventBus.emit("board:moveHandToSupportOpponent", position);
    setOpponentSupportIndex((opponentSupportIndex + 1) % 4); // Cycle 0-3
  };

  const moveDeckToSupportPlayer = () => {
    console.log(`🛡️ [DebugPanel] Move Player Deck to Support button clicked`);
    BattleBoardEventBus.emit("board:moveDeckToSupportPlayer", undefined);
  };

  const moveDeckToSupportOpponent = () => {
    console.log(`🛡️ [DebugPanel] Move Opponent Deck to Support button clicked`);
    BattleBoardEventBus.emit("board:moveDeckToSupportOpponent", undefined);
  };

  const moveSupportToHandPlayer = () => {
    console.log(`🛡️ [DebugPanel] Move Player Support to Hand button clicked - target hand-${playerSupportToHandIndex}`);
    BattleBoardEventBus.emit("board:moveSupportToHandPlayer", undefined);
    setPlayerSupportToHandIndex((playerSupportToHandIndex + 1) % 4); // Cycle 0-3
  };

  const moveSupportToHandOpponent = () => {
    console.log(`🛡️ [DebugPanel] Move Opponent Support to Hand button clicked - target hand-${opponentSupportToHandIndex}`);
    BattleBoardEventBus.emit("board:moveSupportToHandOpponent", undefined);
    setOpponentSupportToHandIndex((opponentSupportToHandIndex + 1) % 4); // Cycle 0-3
  };

  const moveSupportToTrashPlayer = () => {
    console.log(`🗑️ [DebugPanel] Move Player Support to Trash button clicked`);
    BattleBoardEventBus.emit("board:moveSupportToTrashPlayer", undefined);
  };

  const moveSupportToTrashOpponent = () => {
    console.log(`🗑️ [DebugPanel] Move Opponent Support to Trash button clicked`);
    BattleBoardEventBus.emit("board:moveSupportToTrashOpponent", undefined);
  };

  const flipSupportPlayer = () => {
    console.log(`🔄 [DebugPanel] Flip Player Support button clicked`);
    BattleBoardEventBus.emit("board:flipSupportPlayer", undefined);
  };

  const flipSupportOpponent = () => {
    console.log(`🔄 [DebugPanel] Flip Opponent Support button clicked`);
    BattleBoardEventBus.emit("board:flipSupportOpponent", undefined);
  };

  const moveHandToActivePlayer = () => {
    const handPosition = `hand-${playerActiveIndex}` as any;
    console.log(`🎴 [DebugPanel] Move Player Hand to Active button clicked - source ${handPosition}`);
    BattleBoardEventBus.emit("board:moveHandToActivePlayer", handPosition);
    setPlayerActiveIndex((playerActiveIndex + 1) % 4); // Cycle 0-3
  };

  const moveHandToActiveOpponent = () => {
    const handPosition = `hand-${opponentActiveIndex}` as any;
    console.log(`🎴 [DebugPanel] Move Opponent Hand to Active button clicked - source ${handPosition}`);
    BattleBoardEventBus.emit("board:moveHandToActiveOpponent", handPosition);
    setOpponentActiveIndex((opponentActiveIndex + 1) % 4); // Cycle 0-3
  };

  const moveActiveToTrashPlayer = () => {
    console.log(`🗑️ [DebugPanel] Move Player Active to Trash button clicked`);
    BattleBoardEventBus.emit("board:moveActiveToTrashPlayer", undefined);
  };

  const moveActiveToTrashOpponent = () => {
    console.log(`🗑️ [DebugPanel] Move Opponent Active to Trash button clicked`);
    BattleBoardEventBus.emit("board:moveActiveToTrashOpponent", undefined);
  };

  const updatePlayerActiveHP = (hp: number) => {
    console.log(`💚 [DebugPanel] Update Player Active HP: ${hp}`);
    BattleBoardEventBus.emit("board:setPlayerActiveHP", hp);
  };

  const updateOpponentActiveHP = (hp: number) => {
    console.log(`❤️ [DebugPanel] Update Opponent Active HP: ${hp}`);
    BattleBoardEventBus.emit("board:setOpponentActiveHP", hp);
  };

  const updatePlayerAttackC = (value: number) => {
    console.log(`⚔️ [DebugPanel] Update Player Attack C: ${value}`);
    BattleBoardEventBus.emit("board:setPlayerAttackC", value);
  };

  const updatePlayerAttackT = (value: number) => {
    console.log(`🔺 [DebugPanel] Update Player Attack T: ${value}`);
    BattleBoardEventBus.emit("board:setPlayerAttackT", value);
  };

  const updatePlayerAttackX = (value: number) => {
    console.log(`✖️ [DebugPanel] Update Player Attack X: ${value}`);
    BattleBoardEventBus.emit("board:setPlayerAttackX", value);
  };

  const updateOpponentAttackC = (value: number) => {
    console.log(`⚔️ [DebugPanel] Update Opponent Attack C: ${value}`);
    BattleBoardEventBus.emit("board:setOpponentAttackC", value);
  };

  const updateOpponentAttackT = (value: number) => {
    console.log(`🔺 [DebugPanel] Update Opponent Attack T: ${value}`);
    BattleBoardEventBus.emit("board:setOpponentAttackT", value);
  };

  const updateOpponentAttackX = (value: number) => {
    console.log(`✖️ [DebugPanel] Update Opponent Attack X: ${value}`);
    BattleBoardEventBus.emit("board:setOpponentAttackX", value);
  };

  const givePlayerDeck = () => {
    const deckCards = [];

    if (playerCustomCards.trim()) {
      // Use custom card IDs from text area (any delimiter: space, comma, semicolon, etc.)
      const cardIds = playerCustomCards
        .split(/[^a-zA-Z0-9]+/)
        .map((id) => id.trim())
        .filter((id) => id.length > 0);

      for (const rawId of cardIds) {
        // Pad ID to 3 digits (e.g., "5" → "005")
        const cardId = rawId.padStart(3, "0");
        const card = cardData.getCard(cardId);
        if (card) {
          deckCards.push(card);
        } else {
          console.warn(`[Debug] Card ID "${cardId}" not found, skipping`);
        }
      }
      console.log(`[Debug] Giving player custom deck: ${deckCards.length} cards (${cardIds.join(", ")})`);
    } else {
      // Default: Get cards 0-29 (first 30 cards)
      for (let i = 0; i < 30; i++) {
        const cardId = i.toString().padStart(3, "0");
        const card = cardData.getCard(cardId);
        if (card) {
          deckCards.push(card);
        }
      }
      console.log(`[Debug] Giving player default deck: ${deckCards.length} cards (000-029)`);
    }

    BattleBoardEventBus.emit("board:setPlayerDeck", deckCards);
  };

  const giveOpponentDeck = () => {
    const deckCards = [];

    if (opponentCustomCards.trim()) {
      // Use custom card IDs from text area (any delimiter: space, comma, semicolon, etc.)
      const cardIds = opponentCustomCards
        .split(/[^a-zA-Z0-9]+/)
        .map((id) => id.trim())
        .filter((id) => id.length > 0);

      for (const rawId of cardIds) {
        // Pad ID to 3 digits (e.g., "5" → "005")
        const cardId = rawId.padStart(3, "0");
        const card = cardData.getCard(cardId);
        if (card) {
          deckCards.push(card);
        } else {
          console.warn(`[Debug] Card ID "${cardId}" not found, skipping`);
        }
      }
      console.log(`[Debug] Giving opponent custom deck: ${deckCards.length} cards (${cardIds.join(", ")})`);
    } else {
      // Default: Get cards 29-59 (next 30 cards)
      for (let i = 29; i < 59; i++) {
        const cardId = i.toString().padStart(3, "0");
        const card = cardData.getCard(cardId);
        if (card) {
          deckCards.push(card);
        }
      }
      console.log(`[Debug] Giving opponent default deck: ${deckCards.length} cards (029-058)`);
    }

    BattleBoardEventBus.emit("board:setOpponentDeck", deckCards);
  };


  return (
    <div
      className="fixed right-0 top-0 h-screen overflow-y-auto bg-gray-900 text-white p-4 border-l border-gray-700"
      style={{ width: "400px" }}
    >
      <h2 className="text-xl font-bold mb-4 text-blue-400">
        BattleBoard Debug Panel
      </h2>

      {/* Info Areas */}
      <div className="mb-6">
        <h3 className="text-lg font-semibold mb-2 text-green-400">
          Info Text Areas
        </h3>
        <div className="bg-gray-800 p-3 rounded space-y-3 text-sm">
          <div>
            <label className="text-gray-400 block mb-1">Top Info:</label>
            <input
              type="text"
              value={infoTop}
              onChange={(e) => handleInfoChange("infoTop", e.target.value)}
              className="w-full px-2 py-1 bg-gray-700 text-white rounded text-xs"
            />
          </div>
          <div>
            <label className="text-gray-400 block mb-1">Bottom Info:</label>
            <input
              type="text"
              value={infoBottom}
              onChange={(e) => handleInfoChange("infoBottom", e.target.value)}
              className="w-full px-2 py-1 bg-gray-700 text-white rounded text-xs"
            />
          </div>
          <div>
            <label className="text-gray-400 block mb-1">Opponent Info 1:</label>
            <input
              type="text"
              value={opponentInfo1}
              onChange={(e) => handleInfoChange("opponentInfo1", e.target.value)}
              className="w-full px-2 py-1 bg-gray-700 text-white rounded text-xs"
            />
          </div>
          <div>
            <label className="text-gray-400 block mb-1">Opponent Info 2:</label>
            <input
              type="text"
              value={opponentInfo2}
              onChange={(e) => handleInfoChange("opponentInfo2", e.target.value)}
              className="w-full px-2 py-1 bg-gray-700 text-white rounded text-xs"
            />
          </div>
          <div>
            <label className="text-gray-400 block mb-1">Player Info 1:</label>
            <input
              type="text"
              value={playerInfo1}
              onChange={(e) => handleInfoChange("playerInfo1", e.target.value)}
              className="w-full px-2 py-1 bg-gray-700 text-white rounded text-xs"
            />
          </div>
          <div>
            <label className="text-gray-400 block mb-1">Player Info 2:</label>
            <input
              type="text"
              value={playerInfo2}
              onChange={(e) => handleInfoChange("playerInfo2", e.target.value)}
              className="w-full px-2 py-1 bg-gray-700 text-white rounded text-xs"
            />
          </div>
        </div>
      </div>

      {/* Test Controls */}
      <div className="mb-6">
        <h3 className="text-lg font-semibold mb-2 text-yellow-400">
          Test Controls
        </h3>
        <div className="space-y-2">
          {/* Turn Indicator Radio Buttons */}
          <div className="bg-gray-800 p-3 rounded">
            <label className="text-gray-400 block mb-2 text-sm font-semibold">Current Turn:</label>
            <div className="flex gap-4">
              <label className="flex items-center cursor-pointer">
                <input
                  type="radio"
                  name="turn"
                  value="player"
                  checked={currentTurn === "player"}
                  onChange={() => testPlayerTurn()}
                  className="mr-2"
                />
                <span className="text-green-400">Player Turn</span>
              </label>
              <label className="flex items-center cursor-pointer">
                <input
                  type="radio"
                  name="turn"
                  value="opponent"
                  checked={currentTurn === "opponent"}
                  onChange={() => testOpponentTurn()}
                  className="mr-2"
                />
                <span className="text-red-400">Opponent Turn</span>
              </label>
            </div>
          </div>

          {/* Support Zone Toggle Buttons - Horizontal Split */}
          <div className="flex gap-2">
            <button
              onClick={togglePlayerSupport}
              className={`flex-1 px-3 py-2 rounded text-xs ${
                playerSupportVisible
                  ? "bg-green-600 hover:bg-green-700"
                  : "bg-gray-600 hover:bg-gray-700"
              }`}
            >
              {playerSupportVisible ? "✅ Player" : "❌ Player"}
              <br />
              Support
            </button>
            <button
              onClick={toggleOpponentSupport}
              className={`flex-1 px-3 py-2 rounded text-xs ${
                opponentSupportVisible
                  ? "bg-red-600 hover:bg-red-700"
                  : "bg-gray-600 hover:bg-gray-700"
              }`}
            >
              {opponentSupportVisible ? "✅ Opponent" : "❌ Opponent"}
              <br />
              Support
            </button>
          </div>

          {/* Debug Zones Toggle */}
          <button
            onClick={toggleZonesVisible}
            className={`w-full px-4 py-2 rounded text-sm ${
              zonesVisible
                ? "bg-purple-600 hover:bg-purple-700"
                : "bg-gray-600 hover:bg-gray-700"
            }`}
          >
            {zonesVisible ? "✅ Debug Zones Visible" : "❌ Debug Zones Hidden"}
          </button>

          {/* Custom Card IDs Section */}
          <div className="space-y-2 bg-gray-800 p-3 rounded">
            <div className="text-xs text-gray-400 mb-2">
              Custom Card IDs (any delimiter: space, comma, semicolon, etc.)
              <br />
              Examples: "1 2 3", "1,2,3", "1;2;3" | Leave empty for default cards
            </div>
            <div>
              <label className="text-green-400 block mb-1 text-xs font-semibold">Player Cards:</label>
              <textarea
                value={playerCustomCards}
                onChange={(e) => setPlayerCustomCards(e.target.value)}
                placeholder="1 2 3 4 5 or 1,2,3,4,5 (any delimiter)"
                className="w-full px-2 py-1 bg-gray-700 text-white rounded text-xs font-mono"
                rows={2}
              />
            </div>
            <div>
              <label className="text-red-400 block mb-1 text-xs font-semibold">Opponent Cards:</label>
              <textarea
                value={opponentCustomCards}
                onChange={(e) => setOpponentCustomCards(e.target.value)}
                placeholder="30 31 32 33 34 or 30,31,32,33,34 (any delimiter)"
                className="w-full px-2 py-1 bg-gray-700 text-white rounded text-xs font-mono"
                rows={2}
              />
            </div>
          </div>

          {/* Deck Population Buttons - Horizontal Split */}
          <div className="flex gap-2">
            <button
              onClick={givePlayerDeck}
              className="flex-1 px-3 py-2 bg-blue-600 hover:bg-blue-700 rounded text-xs"
            >
              📦 Give Player Deck
            </button>
            <button
              onClick={giveOpponentDeck}
              className="flex-1 px-3 py-2 bg-red-600 hover:bg-red-700 rounded text-xs"
            >
              📦 Give Opponent Deck
            </button>
          </div>

          {/* Draw Card Buttons - Horizontal Split */}
          <div className="flex gap-2">
            <button
              onClick={drawPlayerCard}
              className="flex-1 px-3 py-2 bg-cyan-600 hover:bg-cyan-700 rounded text-xs"
            >
              🎲 Player Draw
              <br />→ Hand ({playerDrawIndex + 1})
            </button>
            <button
              onClick={drawOpponentCard}
              className="flex-1 px-3 py-2 bg-pink-600 hover:bg-pink-700 rounded text-xs"
            >
              🎲 Opponent Draw
              <br />→ Hand ({opponentDrawIndex + 1})
            </button>
          </div>

          {/* Trash Hand Card Buttons - Horizontal Split */}
          <div className="flex gap-2">
            <button
              onClick={trashPlayerHandCard}
              className="flex-1 px-3 py-2 bg-orange-600 hover:bg-orange-700 rounded text-xs"
            >
              🗑️ Player Hand ({playerTrashIndex + 1})
              <br />→ Trash
            </button>
            <button
              onClick={trashOpponentHandCard}
              className="flex-1 px-3 py-2 bg-red-600 hover:bg-red-700 rounded text-xs"
            >
              🗑️ Opponent Hand ({opponentTrashIndex + 1})
              <br />→ Trash
            </button>
          </div>

          {/* Move to DP Buttons - Horizontal Split */}
          <div className="flex gap-2">
            <button
              onClick={moveToDPPlayerCard}
              className="flex-1 px-3 py-2 bg-indigo-600 hover:bg-indigo-700 rounded text-xs"
            >
              🎴 Player Hand ({playerDPIndex + 1})
              <br />→ DP
            </button>
            <button
              onClick={moveToDPOpponentCard}
              className="flex-1 px-3 py-2 bg-violet-600 hover:bg-violet-700 rounded text-xs"
            >
              🎴 Opponent Hand ({opponentDPIndex + 1})
              <br />→ DP
            </button>
          </div>

          {/* Move DP to Trash Buttons - Horizontal Split */}
          <div className="flex gap-2">
            <button
              onClick={moveDPToTrashPlayer}
              className="flex-1 px-3 py-2 bg-amber-600 hover:bg-amber-700 rounded text-xs"
            >
              🗑️ Player
              <br />
              DP → Trash
            </button>
            <button
              onClick={moveDPToTrashOpponent}
              className="flex-1 px-3 py-2 bg-red-700 hover:bg-red-800 rounded text-xs"
            >
              🗑️ Opponent
              <br />
              DP → Trash
            </button>
          </div>

          {/* Move Trash to Deck Buttons - Horizontal Split */}
          <div className="flex gap-2">
            <button
              onClick={moveTrashToDeckPlayer}
              className="flex-1 px-3 py-2 bg-lime-600 hover:bg-lime-700 rounded text-xs"
            >
              📦 Player
              <br />
              Trash → Deck
            </button>
            <button
              onClick={moveTrashToDeckOpponent}
              className="flex-1 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 rounded text-xs"
            >
              📦 Opponent
              <br />
              Trash → Deck
            </button>
          </div>

          {/* Move Deck to Trash Buttons - Horizontal Split */}
          <div className="flex gap-2">
            <button
              onClick={moveDeckToTrashPlayer}
              className="flex-1 px-3 py-2 bg-rose-600 hover:bg-rose-700 rounded text-xs"
            >
              🗑️ Player
              <br />
              Deck → Trash
            </button>
            <button
              onClick={moveDeckToTrashOpponent}
              className="flex-1 px-3 py-2 bg-pink-700 hover:bg-pink-800 rounded text-xs"
            >
              🗑️ Opponent
              <br />
              Deck → Trash
            </button>
          </div>

          {/* Move DP to Hand Buttons - Horizontal Split */}
          <div className="flex gap-2">
            <button
              onClick={moveDPToHandPlayer}
              className="flex-1 px-3 py-2 bg-teal-600 hover:bg-teal-700 rounded text-xs"
            >
              🎴 Player
              <br />
              DP → Hand ({playerDPToHandIndex + 1})
            </button>
            <button
              onClick={moveDPToHandOpponent}
              className="flex-1 px-3 py-2 bg-cyan-700 hover:bg-cyan-800 rounded text-xs"
            >
              🎴 Opponent
              <br />
              DP → Hand ({opponentDPToHandIndex + 1})
            </button>
          </div>

          {/* Move Hand to Support Buttons - Horizontal Split */}
          <div className="flex gap-2">
            <button
              onClick={moveHandToSupportPlayer}
              className="flex-1 px-3 py-2 bg-sky-600 hover:bg-sky-700 rounded text-xs"
            >
              🛡️ Player Hand ({playerSupportIndex + 1})
              <br />→ Support
            </button>
            <button
              onClick={moveHandToSupportOpponent}
              className="flex-1 px-3 py-2 bg-blue-700 hover:bg-blue-800 rounded text-xs"
            >
              🛡️ Opponent Hand ({opponentSupportIndex + 1})
              <br />→ Support
            </button>
          </div>

          {/* Move Deck to Support Buttons - Horizontal Split */}
          <div className="flex gap-2">
            <button
              onClick={moveDeckToSupportPlayer}
              className="flex-1 px-3 py-2 bg-slate-600 hover:bg-slate-700 rounded text-xs"
            >
              🛡️ Player
              <br />
              Deck → Support
            </button>
            <button
              onClick={moveDeckToSupportOpponent}
              className="flex-1 px-3 py-2 bg-gray-700 hover:bg-gray-800 rounded text-xs"
            >
              🛡️ Opponent
              <br />
              Deck → Support
            </button>
          </div>

          {/* Move Support to Hand Buttons - Horizontal Split */}
          <div className="flex gap-2">
            <button
              onClick={moveSupportToHandPlayer}
              className="flex-1 px-3 py-2 bg-fuchsia-600 hover:bg-fuchsia-700 rounded text-xs"
            >
              🛡️ Player
              <br />
              Support → Hand ({playerSupportToHandIndex + 1})
            </button>
            <button
              onClick={moveSupportToHandOpponent}
              className="flex-1 px-3 py-2 bg-purple-700 hover:bg-purple-800 rounded text-xs"
            >
              🛡️ Opponent
              <br />
              Support → Hand ({opponentSupportToHandIndex + 1})
            </button>
          </div>

          {/* Move Support to Trash Buttons - Horizontal Split */}
          <div className="flex gap-2">
            <button
              onClick={moveSupportToTrashPlayer}
              className="flex-1 px-3 py-2 bg-orange-700 hover:bg-orange-800 rounded text-xs"
            >
              🗑️ Player
              <br />
              Support → Trash
            </button>
            <button
              onClick={moveSupportToTrashOpponent}
              className="flex-1 px-3 py-2 bg-red-800 hover:bg-red-900 rounded text-xs"
            >
              🗑️ Opponent
              <br />
              Support → Trash
            </button>
          </div>

          {/* Flip Support Buttons - Horizontal Split */}
          <div className="flex gap-2">
            <button
              onClick={flipSupportPlayer}
              className="flex-1 px-3 py-2 bg-yellow-600 hover:bg-yellow-700 rounded text-xs"
            >
              🔄 Player
              <br />
              Flip Support
            </button>
            <button
              onClick={flipSupportOpponent}
              className="flex-1 px-3 py-2 bg-amber-700 hover:bg-amber-800 rounded text-xs"
            >
              🔄 Opponent
              <br />
              Flip Support
            </button>
          </div>

          {/* Move Hand to Active Buttons - Horizontal Split */}
          <div className="flex gap-2">
            <button
              onClick={moveHandToActivePlayer}
              className="flex-1 px-3 py-2 bg-purple-600 hover:bg-purple-700 rounded text-xs"
            >
              🎴 Player
              <br />
              Hand → Active ({playerActiveIndex + 1})
            </button>
            <button
              onClick={moveHandToActiveOpponent}
              className="flex-1 px-3 py-2 bg-purple-800 hover:bg-purple-900 rounded text-xs"
            >
              🎴 Opponent
              <br />
              Hand → Active ({opponentActiveIndex + 1})
            </button>
          </div>

          {/* Move Active to Trash Buttons - Horizontal Split */}
          <div className="flex gap-2">
            <button
              onClick={moveActiveToTrashPlayer}
              className="flex-1 px-3 py-2 bg-red-600 hover:bg-red-700 rounded text-xs"
            >
              🗑️ Player
              <br />
              Active → Trash
            </button>
            <button
              onClick={moveActiveToTrashOpponent}
              className="flex-1 px-3 py-2 bg-red-800 hover:bg-red-900 rounded text-xs"
            >
              🗑️ Opponent
              <br />
              Active → Trash
            </button>
          </div>
        </div>
      </div>

      {/* HP Controls */}
      <div className="mb-6">
        <h3 className="text-lg font-semibold mb-2 text-pink-400">
          Active Card HP
        </h3>
        <div className="bg-gray-800 p-3 rounded space-y-3 text-sm">
          <div className="flex gap-2">
            <div className="flex-1">
              <label className="text-gray-400 block mb-1">Player HP:</label>
              <input
                type="number"
                defaultValue={0}
                onChange={(e) => updatePlayerActiveHP(parseInt(e.target.value) || 0)}
                className="w-full px-2 py-1 bg-gray-700 text-white rounded text-xs"
                min="0"
                max="9999"
              />
            </div>
            <div className="flex-1">
              <label className="text-gray-400 block mb-1">Opponent HP:</label>
              <input
                type="number"
                defaultValue={0}
                onChange={(e) => updateOpponentActiveHP(parseInt(e.target.value) || 0)}
                className="w-full px-2 py-1 bg-gray-700 text-white rounded text-xs"
                min="0"
                max="9999"
              />
            </div>
          </div>
          <div className="text-xs text-gray-500">
            Updates HP of topmost active card (active-2 → active-1 → active-0)
          </div>
        </div>
      </div>

      {/* Attack Power Controls */}
      <div className="mb-6">
        <h3 className="text-lg font-semibold mb-2 text-orange-400">
          Attack Powers
        </h3>
        <div className="bg-gray-800 p-3 rounded space-y-3 text-sm">
          {/* Player Attack Powers */}
          <div>
            <label className="text-green-400 block mb-2 font-semibold">Player:</label>
            <div className="flex gap-2">
              <div className="flex-1">
                <label className="text-gray-400 block mb-1 text-xs">⚫ Circle:</label>
                <input
                  type="number"
                  defaultValue={0}
                  onChange={(e) => updatePlayerAttackC(parseInt(e.target.value) || 0)}
                  className="w-full px-2 py-1 bg-gray-700 text-white rounded text-xs"
                  min="0"
                  max="9999"
                />
              </div>
              <div className="flex-1">
                <label className="text-gray-400 block mb-1 text-xs">🔺 Triangle:</label>
                <input
                  type="number"
                  defaultValue={0}
                  onChange={(e) => updatePlayerAttackT(parseInt(e.target.value) || 0)}
                  className="w-full px-2 py-1 bg-gray-700 text-white rounded text-xs"
                  min="0"
                  max="9999"
                />
              </div>
              <div className="flex-1">
                <label className="text-gray-400 block mb-1 text-xs">✖️ Cross:</label>
                <input
                  type="number"
                  defaultValue={0}
                  onChange={(e) => updatePlayerAttackX(parseInt(e.target.value) || 0)}
                  className="w-full px-2 py-1 bg-gray-700 text-white rounded text-xs"
                  min="0"
                  max="9999"
                />
              </div>
            </div>
          </div>

          {/* Opponent Attack Powers */}
          <div>
            <label className="text-red-400 block mb-2 font-semibold">Opponent:</label>
            <div className="flex gap-2">
              <div className="flex-1">
                <label className="text-gray-400 block mb-1 text-xs">⚫ Circle:</label>
                <input
                  type="number"
                  defaultValue={0}
                  onChange={(e) => updateOpponentAttackC(parseInt(e.target.value) || 0)}
                  className="w-full px-2 py-1 bg-gray-700 text-white rounded text-xs"
                  min="0"
                  max="9999"
                />
              </div>
              <div className="flex-1">
                <label className="text-gray-400 block mb-1 text-xs">🔺 Triangle:</label>
                <input
                  type="number"
                  defaultValue={0}
                  onChange={(e) => updateOpponentAttackT(parseInt(e.target.value) || 0)}
                  className="w-full px-2 py-1 bg-gray-700 text-white rounded text-xs"
                  min="0"
                  max="9999"
                />
              </div>
              <div className="flex-1">
                <label className="text-gray-400 block mb-1 text-xs">✖️ Cross:</label>
                <input
                  type="number"
                  defaultValue={0}
                  onChange={(e) => updateOpponentAttackX(parseInt(e.target.value) || 0)}
                  className="w-full px-2 py-1 bg-gray-700 text-white rounded text-xs"
                  min="0"
                  max="9999"
                />
              </div>
            </div>
          </div>

          <div className="text-xs text-gray-500">
            Manually set attack power values with animated counting
          </div>
        </div>
      </div>
    </div>
  );
}
