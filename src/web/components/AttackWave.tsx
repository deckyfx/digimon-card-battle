/**
 * AttackWave - Radial wave animation for attack effects
 *
 * Creates two wave effects:
 * 1. Expanding wave from attacker (radial red light expanding outward)
 * 2. Gathering wave to target (radial wave contracting inward)
 */

import React from "react";
import { motion } from "framer-motion";

interface AttackWaveProps {
  from: { x: number; y: number };
  to: { x: number; y: number };
  onComplete: () => void;
}

export const AttackWave: React.FC<AttackWaveProps> = ({
  from,
  to,
  onComplete,
}) => {
  return (
    <>
      {/* Expanding wave from attacker */}
      <motion.div
        className="attack-wave-expand"
        style={{
          position: "absolute",
          left: from.x,
          top: from.y,
          width: 100,
          height: 100,
          borderRadius: "50%",
          border: "4px solid rgba(239, 68, 68, 0.9)", // Red
          transform: "translate(-50%, -50%)",
          boxShadow: "0 0 20px rgba(239, 68, 68, 0.6)",
          pointerEvents: "none",
        }}
        initial={{ scale: 0, opacity: 1 }}
        animate={{ scale: 8, opacity: 0 }}
        transition={{
          duration: 0.6,
          ease: "easeOut",
        }}
      />

      {/* Gathering wave to target */}
      <motion.div
        className="attack-wave-gather"
        style={{
          position: "absolute",
          left: to.x,
          top: to.y,
          width: 400,
          height: 400,
          borderRadius: "50%",
          border: "4px solid rgba(239, 68, 68, 0.9)",
          transform: "translate(-50%, -50%)",
          boxShadow: "0 0 30px rgba(239, 68, 68, 0.8)",
          pointerEvents: "none",
        }}
        initial={{ scale: 4, opacity: 0 }}
        animate={{ scale: 0, opacity: 1 }}
        transition={{
          duration: 0.4,
          delay: 0.3,
          ease: "easeIn",
        }}
        onAnimationComplete={onComplete}
      />
    </>
  );
};
