/**
 * WebGL/Phaser Game Configuration
 */

/**
 * Show FPS counter in top-left corner
 */
export const SHOW_FPS_COUNTER = true;

/**
 * Enable debug mode for development
 */
export const DEBUG_MODE = true;

/**
 * Show debug zone visualizations on BattleBoard
 * (colored boxes and labels for UI zones)
 */
export const SHOW_DEBUG_BATTLE_BOARD_ZONES = true;

/**
 * Debug mode switches - toggle which system to debug
 * Only one should be true at a time for clear testing
 */

/**
 * Debug single Card object (demo card in center)
 * Enables: CardDebugPanel, demo card rendering
 * Disables: BattleBoard, BattleBoardDebugPanel
 */
export const DEBUG_CARD_OBJECT = false;

/**
 * Debug BattleBoard object (full battle board)
 * Enables: BattleBoard, BattleBoardDebugPanel
 * Disables: Demo card, CardDebugPanel
 */
export const DEBUG_BATTLEBOARD_OBJECT = false;

/**
 * Debug Dialog object (9-patch dialog rendering)
 * Enables: Dialog9Patch testing and visualization
 * Disables: BattleBoard, Card objects
 */
export const DEBUG_DIALOG_OBJECT = false;

/**
 * Debug CardInfo object (card information display panel)
 * Enables: CardInfo rendering with zone plotting, CardInfoDebugPanel
 * Can be used together with DEBUG_BATTLEBOARD_OBJECT for card highlighting
 */
export const DEBUG_CARDINFO_OBJECT = false;

/**
 * Debug SelectAttack object (attack selection display panel)
 * Enables: SelectAttack rendering with zone plotting, SelectAttackDebugPanel
 * Shows attack selection UI for player/opponent
 */
export const DEBUG_SELECT_ATTACK = true;

/**
 * Debug Attack object (attack animation display)
 * Enables: Attack rendering with slide animations, AttackDebugPanel
 * Shows attack slide-in animations for player/opponent
 */
export const DEBUG_ATTACK_OBJECT = false;
