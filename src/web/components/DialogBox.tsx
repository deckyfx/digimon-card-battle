/**
 * DialogBox - Narrative dialog component
 * Shows speaker name and message with animated entrance
 */
import React from "react";
import { motion } from "framer-motion";
import "./DialogBox.css";

interface DialogBoxProps {
  speaker: string;
  message: string;
  onClose: () => void;
}

export const DialogBox: React.FC<DialogBoxProps> = ({
  speaker,
  message,
  onClose,
}) => {
  return (
    <div className="dialog-overlay">
      <motion.div
        className="dialog-box"
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0, opacity: 0 }}
        transition={{ type: "spring", duration: 0.3 }}
      >
        <div className="dialog-speaker">{speaker}</div>
        <div className="dialog-message">{message}</div>
        <button className="dialog-ok-button" onClick={onClose}>
          OK
        </button>
      </motion.div>
    </div>
  );
};
