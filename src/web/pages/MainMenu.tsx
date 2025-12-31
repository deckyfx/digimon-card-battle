import React from "react";
import { navigate } from "../App";

/**
 * Main Menu page with navigation buttons
 */
export function MainMenu() {
  return (
    <div className="flex flex-col items-center justify-center py-20">
      <h2 className="text-3xl font-bold mb-8 text-foreground">Main Menu</h2>
      <div className="flex flex-col gap-4 w-64">
        <button
          onClick={() => navigate("/players")}
          className="bg-primary hover:bg-primary/80 text-white font-bold py-4 px-8 rounded-lg text-lg transition-colors"
        >
          Players
        </button>
        <button
          onClick={() => navigate("/cards")}
          className="bg-secondary hover:bg-secondary/80 text-white font-bold py-4 px-8 rounded-lg text-lg transition-colors"
        >
          Card Database
        </button>
      </div>
    </div>
  );
}
