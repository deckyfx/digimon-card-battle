/**
 * BattleCountdown - Large countdown overlay (3, 2, 1) at battle start
 *
 * Displays in center of screen for 3 seconds before battle begins.
 * Helps with debugging and provides visual feedback for battle start.
 */

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import "./BattleCountdown.css";

interface BattleCountdownProps {
  onComplete: () => void;
}

export const BattleCountdown: React.FC<BattleCountdownProps> = ({
  onComplete,
}) => {
  const [count, setCount] = useState(3);
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    if (count === 0) {
      // Countdown finished, hide and notify parent
      setIsVisible(false);
      setTimeout(onComplete, 300); // Wait for exit animation
      return;
    }

    // Decrement count every second
    const timer = setTimeout(() => {
      setCount(count - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [count, onComplete]);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          className="battle-countdown-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
        >
          <motion.div
            key={count}
            className="countdown-number"
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 1.5, opacity: 0 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
          >
            {count}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
