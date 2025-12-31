import React from "react";

interface Props {
  battleId: string;
  playerId: string;
}

/**
 * BattleArena - Main battle page
 * TODO: Rewrite to use new BattleServer WebSocket protocol via ClientSDK, make this page works like the cli-client
 */
export function BattleArena({ battleId, playerId }: Props) {
  return (
    <div style={{ padding: "20px", textAlign: "center" }}>
      <h1>Battle Arena</h1>
      <p>Battle ID: {battleId}</p>
      <p>Player ID: {playerId}</p>
      <p style={{ color: "#888", marginTop: "40px" }}>
        This page is being rewritten to use the new BattleServer system.
      </p>
    </div>
  );
}
