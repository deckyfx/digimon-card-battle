/**
 * Simple file logger for CLI client debugging
 */
import { appendFileSync } from "fs";
import { join } from "path";

const LOG_FILE = join(process.cwd(), "cli-client-debug.log");

export function log(message: string, data?: any) {
  const timestamp = new Date().toISOString();
  const logLine = data
    ? `[${timestamp}] ${message} ${JSON.stringify(data, null, 2)}\n`
    : `[${timestamp}] ${message}\n`;

  try {
    appendFileSync(LOG_FILE, logLine);
  } catch (err) {
    // Silent fail if we can't write to log
  }
}

export function clearLog() {
  try {
    const fs = require("fs");
    fs.writeFileSync(LOG_FILE, `=== CLI Client Debug Log Started at ${new Date().toISOString()} ===\n`);
  } catch (err) {
    // Silent fail
  }
}
