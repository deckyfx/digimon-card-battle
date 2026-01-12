import { useBattleBoardStore } from "../store/battleBoardStore";
import { BattleBoardEventBus } from "../eventBuses/BattleBoardEventBus";
import { cardData } from "../loaders/cardData";
import { CardEventBus } from "../eventBuses/CardEventBus";
import { useState, useEffect, Suspense } from "react";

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
    playerIsTurn,
    playerName,
    playerDeckName,
    playerDeckCount,
    playerTrashCount,
    playerDPCount,
    playerWinCount,
    opponentIsTurn,
    opponentName,
    opponentDeckName,
    opponentDeckCount,
    opponentTrashCount,
    opponentDPCount,
    opponentWinCount,
    playerSupportVisible,
    opponentSupportVisible,
  } = useBattleBoardStore();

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
    BattleBoardEventBus.emit("board:setPlayerTurn", true);
    BattleBoardEventBus.emit("board:setOpponentTurn", false);
  };

  const testOpponentTurn = () => {
    BattleBoardEventBus.emit("board:setPlayerTurn", false);
    BattleBoardEventBus.emit("board:setOpponentTurn", true);
  };

  const testPlayerDraw = () => {
    // Simulate drawing a card to hand position 0
    BattleBoardEventBus.emit("board:setPlayerHand", {
      index: 0,
      cardId: "CARD_001",
    });
    BattleBoardEventBus.emit(
      "board:setPlayerDeckCount",
      Math.max(0, playerDeckCount - 1)
    );
  };

  const testPlayerDP = () => {
    // Increment player DP count
    BattleBoardEventBus.emit(
      "board:setPlayerDPCount",
      Math.min(8, playerDPCount + 1)
    );
  };

  const togglePlayerSupport = () => {
    const newPlayerSupport = !playerSupportVisible;
    BattleBoardEventBus.emit("board:setPlayerSupport", newPlayerSupport);
  };

  const toggleOpponentSupport = () => {
    const newOpponentSupport = !opponentSupportVisible;
    BattleBoardEventBus.emit("board:setOpponentSupport", newOpponentSupport);
  };

  const testReset = () => {
    BattleBoardEventBus.emit("board:reset", undefined);
  };

  const drawPlayerCard = () => {
    console.log("🎲 [DebugPanel] Draw Player Card button clicked - emitting event");
    BattleBoardEventBus.emit("board:drawPlayerCard", undefined);
    console.log("🎲 [DebugPanel] Event emitted");
  };

  const drawOpponentCard = () => {
    console.log("🎲 [DebugPanel] Draw Opponent Card button clicked - emitting event");
    BattleBoardEventBus.emit("board:drawOpponentCard", undefined);
    console.log("🎲 [DebugPanel] Event emitted");
  };

  const givePlayerDeck = () => {
    // Get cards 0-29 (first 30 cards)
    const deckCards = [];
    for (let i = 0; i < 30; i++) {
      const cardId = i.toString().padStart(3, "0");
      const card = cardData.getCard(cardId);
      if (card) {
        deckCards.push(card);
      }
    }
    console.log(`[Debug] Giving player deck: ${deckCards.length} cards (000-029)`);
    BattleBoardEventBus.emit("board:setPlayerDeck", deckCards);
  };

  const giveOpponentDeck = () => {
    // Get cards 29-59 (next 30 cards)
    const deckCards = [];
    for (let i = 29; i < 59; i++) {
      const cardId = i.toString().padStart(3, "0");
      const card = cardData.getCard(cardId);
      if (card) {
        deckCards.push(card);
      }
    }
    console.log(`[Debug] Giving opponent deck: ${deckCards.length} cards (029-058)`);
    BattleBoardEventBus.emit("board:setOpponentDeck", deckCards);
  };

  // Card selector state
  const [selectedCardId, setSelectedCardId] = useState<string>("001");
  const [availableCards, setAvailableCards] = useState<Array<{ number: string; name: string; specialty: string }>>([]);

  // Listen for card data loaded event from Phaser
  useEffect(() => {
    const handleCardDataLoaded = (data: { count: number }) => {
      console.log(`[DebugPanel] Card data loaded event received: ${data.count} cards`);

      // Now populate the dropdown
      const cards = cardData.getAllCards().map((card) => ({
        number: card.number,
        name: card.name,
        specialty: card.specialty,
      }));
      setAvailableCards(cards);

      console.log(`[DebugPanel] Populated card selector with ${cards.length} cards`);
    };

    // Subscribe to event
    CardEventBus.on("system:cardDataLoaded", handleCardDataLoaded);

    // Cleanup listener on unmount
    return () => {
      CardEventBus.off("system:cardDataLoaded", handleCardDataLoaded);
    };
  }, []);

  const handleCardSelect = (cardId: string) => {
    setSelectedCardId(cardId);
    const card = cardData.getCard(cardId);
    if (card) {
      console.log(`[Debug] Selected card: ${card.number} - ${card.name} (${card.specialty})`);
    }
  };

  const handleAddToPlayerHand = (handIndex: number) => {
    const card = cardData.getCard(selectedCardId);
    if (card) {
      console.log(`[Debug] Adding ${card.name} to player hand position ${handIndex}`);
      BattleBoardEventBus.emit("board:setPlayerHand", {
        index: handIndex,
        cardId: selectedCardId,
      });
    }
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

      {/* Player State */}
      <div className="mb-6">
        <h3 className="text-lg font-semibold mb-2 text-green-400">
          Player State
        </h3>
        <div className="bg-gray-800 p-3 rounded space-y-2 text-sm">
          <div>
            <span className="text-gray-400">Name:</span> {playerName}
          </div>
          <div>
            <span className="text-gray-400">Deck:</span> {playerDeckName}
          </div>
          <div>
            <span className="text-gray-400">Is Turn:</span>{" "}
            {playerIsTurn ? "✅ Yes" : "❌ No"}
          </div>
          <div>
            <span className="text-gray-400">Deck Count:</span>{" "}
            {playerDeckCount}
          </div>
          <div>
            <span className="text-gray-400">Trash Count:</span>{" "}
            {playerTrashCount}
          </div>
          <div>
            <span className="text-gray-400">DP Count:</span> {playerDPCount}/8
          </div>
          <div>
            <span className="text-gray-400">Win Count:</span> {playerWinCount}
            /3
          </div>
        </div>
      </div>

      {/* Opponent State */}
      <div className="mb-6">
        <h3 className="text-lg font-semibold mb-2 text-red-400">
          Opponent State
        </h3>
        <div className="bg-gray-800 p-3 rounded space-y-2 text-sm">
          <div>
            <span className="text-gray-400">Name:</span> {opponentName}
          </div>
          <div>
            <span className="text-gray-400">Deck:</span> {opponentDeckName}
          </div>
          <div>
            <span className="text-gray-400">Is Turn:</span>{" "}
            {opponentIsTurn ? "✅ Yes" : "❌ No"}
          </div>
          <div>
            <span className="text-gray-400">Deck Count:</span>{" "}
            {opponentDeckCount}
          </div>
          <div>
            <span className="text-gray-400">Trash Count:</span>{" "}
            {opponentTrashCount}
          </div>
          <div>
            <span className="text-gray-400">DP Count:</span>{" "}
            {opponentDPCount}/8
          </div>
          <div>
            <span className="text-gray-400">Win Count:</span>{" "}
            {opponentWinCount}/3
          </div>
        </div>
      </div>

      {/* Card Selector */}
      <div className="mb-6">
        <h3 className="text-lg font-semibold mb-2 text-purple-400">
          Card Selector
        </h3>
        <Suspense
          fallback={
            <div className="bg-gray-800 p-3 rounded">
              <div className="w-full px-2 py-1 bg-gray-700 text-gray-400 rounded text-xs text-center">
                <span className="inline-block animate-spin mr-2">⏳</span>
                Loading cards from database...
              </div>
            </div>
          }
        >
          <div className="bg-gray-800 p-3 rounded space-y-3 text-sm">
            <div>
              <label className="text-gray-400 block mb-1">
                Select Card {availableCards.length > 0 && `(${availableCards.length})`}:
              </label>
              {availableCards.length === 0 ? (
                <div className="w-full px-2 py-1 bg-gray-700 text-gray-400 rounded text-xs text-center">
                  <span className="inline-block animate-spin mr-2">⏳</span>
                  Loading cards...
                </div>
              ) : (
                <select
                  value={selectedCardId}
                  onChange={(e) => handleCardSelect(e.target.value)}
                  className="w-full px-2 py-1 bg-gray-700 text-white rounded text-xs"
                >
                  {availableCards.map((card) => (
                    <option key={card.number} value={card.number}>
                      {card.number} - {card.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

          {/* Card Details */}
          {selectedCardId && cardData.isLoaded() && (
            <div className="text-xs text-gray-300 bg-gray-700 p-2 rounded">
              {(() => {
                const card = cardData.getCard(selectedCardId);
                if (!card) return null;
                return (
                  <div>
                    <div><span className="text-gray-400">Name:</span> {card.name}</div>
                    <div><span className="text-gray-400">Type:</span> {card.type}</div>
                    <div><span className="text-gray-400">Level:</span> {card.level}</div>
                    <div><span className="text-gray-400">Specialty:</span> {card.specialty}</div>
                    <div><span className="text-gray-400">HP:</span> {card.hp}</div>
                    <div><span className="text-gray-400">Circle:</span> {card.cAttack} ({card.cPow})</div>
                  </div>
                );
              })()}
            </div>
          )}

            {/* Add to Hand buttons */}
            <div className="grid grid-cols-4 gap-1">
              {[0, 1, 2, 3].map((index) => (
                <button
                  key={index}
                  onClick={() => handleAddToPlayerHand(index)}
                  disabled={availableCards.length === 0}
                  className={`px-2 py-1 rounded text-xs ${
                    availableCards.length === 0
                      ? "bg-gray-600 text-gray-400 cursor-not-allowed"
                      : "bg-blue-600 hover:bg-blue-700"
                  }`}
                >
                  Hand {index}
                </button>
              ))}
            </div>
          </div>
        </Suspense>
      </div>

      {/* Test Controls */}
      <div className="mb-6">
        <h3 className="text-lg font-semibold mb-2 text-yellow-400">
          Test Controls
        </h3>
        <div className="space-y-2">
          <button
            onClick={testPlayerTurn}
            className="w-full px-4 py-2 bg-green-600 hover:bg-green-700 rounded text-sm"
          >
            Set Player Turn
          </button>
          <button
            onClick={testOpponentTurn}
            className="w-full px-4 py-2 bg-red-600 hover:bg-red-700 rounded text-sm"
          >
            Set Opponent Turn
          </button>
          <button
            onClick={testPlayerDraw}
            className="w-full px-4 py-2 bg-purple-600 hover:bg-purple-700 rounded text-sm"
          >
            Player Draw Card
          </button>
          <button
            onClick={testPlayerDP}
            className="w-full px-4 py-2 bg-orange-600 hover:bg-orange-700 rounded text-sm"
          >
            Player +1 DP
          </button>

          {/* Support Toggle Buttons - Horizontal Split */}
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

          {/* Deck Population Buttons - Horizontal Split */}
          <div className="flex gap-2">
            <button
              onClick={givePlayerDeck}
              disabled={availableCards.length === 0}
              className={`flex-1 px-3 py-2 rounded text-xs ${
                availableCards.length === 0
                  ? "bg-gray-600 text-gray-400 cursor-not-allowed"
                  : "bg-blue-600 hover:bg-blue-700"
              }`}
            >
              Player Deck
              <br />
              (Cards 0-29)
            </button>
            <button
              onClick={giveOpponentDeck}
              disabled={availableCards.length === 0}
              className={`flex-1 px-3 py-2 rounded text-xs ${
                availableCards.length === 0
                  ? "bg-gray-600 text-gray-400 cursor-not-allowed"
                  : "bg-red-600 hover:bg-red-700"
              }`}
            >
              Opponent Deck
              <br />
              (Cards 29-58)
            </button>
          </div>

          {/* Draw Card Buttons - Horizontal Split */}
          <div className="flex gap-2">
            <button
              onClick={drawPlayerCard}
              disabled={availableCards.length === 0}
              className={`flex-1 px-3 py-2 rounded text-xs ${
                availableCards.length === 0
                  ? "bg-gray-600 text-gray-400 cursor-not-allowed"
                  : "bg-cyan-600 hover:bg-cyan-700"
              }`}
            >
              Player
              <br />
              Draw Card
            </button>
            <button
              onClick={drawOpponentCard}
              disabled={availableCards.length === 0}
              className={`flex-1 px-3 py-2 rounded text-xs ${
                availableCards.length === 0
                  ? "bg-gray-600 text-gray-400 cursor-not-allowed"
                  : "bg-pink-600 hover:bg-pink-700"
              }`}
            >
              Opponent
              <br />
              Draw Card
            </button>
          </div>

          <button
            onClick={testReset}
            className="w-full px-4 py-2 bg-gray-600 hover:bg-gray-700 rounded text-sm"
          >
            Reset Board
          </button>
        </div>
      </div>
    </div>
  );
}
