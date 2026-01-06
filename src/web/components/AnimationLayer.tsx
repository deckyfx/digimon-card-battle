/**
 * AnimationLayer - Portal-based animation layer for card movements and effects
 *
 * Renders at the top level (z-index: 9999) to ensure animations work across
 * any DOM hierarchy. Uses Framer Motion for smooth transitions.
 */

import React from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Card } from "./Card";
import type { CardData } from "./Card";
import { AttackWave } from "./AttackWave";

/**
 * Animating card data structure
 */
export interface AnimatingCard {
  id: string;
  type: "move" | "attack";
  cardData?: CardData; // Only for move type
  from: { x: number; y: number; scale?: number };
  to: { x: number; y: number; scale?: number };
  onComplete: () => void;
}

interface AnimationLayerProps {
  animatingCards: AnimatingCard[];
}

/**
 * AnimationLayer component - renders animations in a portal above all content
 */
export const AnimationLayer: React.FC<AnimationLayerProps> = ({
  animatingCards,
}) => {
  // Don't render if there are no animations
  if (animatingCards.length === 0) {
    return null;
  }

  return createPortal(
    <div
      className="animation-layer"
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        pointerEvents: "none",
        zIndex: 9999,
      }}
    >
      <AnimatePresence>
        {animatingCards.map((card) => {
          if (card.type === "move") {
            return (
              <motion.div
                key={card.id}
                className="animating-card"
                style={{
                  position: "absolute",
                  transform: "translate(-50%, -50%)", // Center on coordinates
                  pointerEvents: "none",
                }}
                initial={{
                  x: card.from.x,
                  y: card.from.y,
                  scale: card.from.scale || 1,
                }}
                animate={{
                  x: card.to.x,
                  y: card.to.y,
                  scale: card.to.scale || 1,
                }}
                exit={{ opacity: 0, scale: 0 }}
                transition={{
                  duration: 0.5,
                  ease: "easeInOut",
                }}
                onAnimationComplete={card.onComplete}
              >
                <Card
                  card={card.cardData || { id: "back", name: "Card", type: "unknown", faceDown: true }}
                  size="medium"
                />
              </motion.div>
            );
          } else if (card.type === "attack") {
            return (
              <AttackWave
                key={card.id}
                from={card.from}
                to={card.to}
                onComplete={card.onComplete}
              />
            );
          }
          return null;
        })}
      </AnimatePresence>
    </div>,
    document.body
  );
};
