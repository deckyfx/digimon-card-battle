/**
 * Winston Logger Configuration with Daily Rotation
 *
 * Provides structured logging with:
 * - Daily rotating log files
 * - Separate files for different log levels
 * - Color-coded console output in development
 * - Automatic log file cleanup (14 days retention)
 */

import winston from "winston";
import DailyRotateFile from "winston-daily-rotate-file";
import path from "path";

// Define log levels
const levels = {
  error: 0,
  warn: 1,
  info: 2,
  http: 3,
  debug: 4,
};

// Define colors for console output
const colors = {
  error: "red",
  warn: "yellow",
  info: "green",
  http: "magenta",
  debug: "cyan",
};

// Tell winston about our colors
winston.addColors(colors);

// Determine log level based on environment
const level = () => {
  const env = process.env.NODE_ENV || "development";
  const isDevelopment = env === "development";
  return isDevelopment ? "debug" : "info";
};

// Custom format for console output
const consoleFormat = winston.format.combine(
  winston.format.timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
  winston.format.colorize({ all: true }),
  winston.format.printf((info) => {
    const { timestamp, level, message, ...meta } = info;
    const metaStr = Object.keys(meta).length ? JSON.stringify(meta, null, 2) : "";
    return `[${timestamp}] ${level}: ${message} ${metaStr}`;
  })
);

// Custom format for file output (JSON for easy parsing)
const fileFormat = winston.format.combine(
  winston.format.timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
  winston.format.errors({ stack: true }),
  winston.format.splat(),
  winston.format.json()
);

// Create logs directory path
const logsDir = path.join(process.cwd(), "data", "logs");

// Daily rotate transport for all logs
const allLogsTransport = new DailyRotateFile({
  filename: path.join(logsDir, "application-%DATE%.log"),
  datePattern: "YYYY-MM-DD",
  zippedArchive: true,
  maxSize: "20m",
  maxFiles: "14d", // Keep logs for 14 days
  format: fileFormat,
});

// Daily rotate transport for error logs only
const errorLogsTransport = new DailyRotateFile({
  filename: path.join(logsDir, "error-%DATE%.log"),
  datePattern: "YYYY-MM-DD",
  zippedArchive: true,
  maxSize: "20m",
  maxFiles: "30d", // Keep error logs for 30 days
  level: "error",
  format: fileFormat,
});

// Daily rotate transport for HTTP request logs
const httpLogsTransport = new DailyRotateFile({
  filename: path.join(logsDir, "http-%DATE%.log"),
  datePattern: "YYYY-MM-DD",
  zippedArchive: true,
  maxSize: "20m",
  maxFiles: "7d", // Keep HTTP logs for 7 days
  level: "http",
  format: fileFormat,
});

// Console transport for development
const consoleTransport = new winston.transports.Console({
  format: consoleFormat,
});

// Create the logger
const logger = winston.createLogger({
  level: level(),
  levels,
  transports: [
    consoleTransport,
    allLogsTransport,
    errorLogsTransport,
    httpLogsTransport,
  ],
  // Don't exit on handled exceptions
  exitOnError: false,
});

// Handle uncaught exceptions and unhandled rejections
logger.exceptions.handle(
  new DailyRotateFile({
    filename: path.join(logsDir, "exceptions-%DATE%.log"),
    datePattern: "YYYY-MM-DD",
    zippedArchive: true,
    maxSize: "20m",
    maxFiles: "30d",
    format: fileFormat,
  })
);

logger.rejections.handle(
  new DailyRotateFile({
    filename: path.join(logsDir, "rejections-%DATE%.log"),
    datePattern: "YYYY-MM-DD",
    zippedArchive: true,
    maxSize: "20m",
    maxFiles: "30d",
    format: fileFormat,
  })
);

// Log startup message
logger.info("Logger initialized", {
  level: level(),
  environment: process.env.NODE_ENV || "development",
  logsDirectory: logsDir,
});

// Override global console methods to route through winston
// This allows existing console.log/warn/error calls to automatically use winston
const originalConsole = {
  log: console.log,
  info: console.info,
  warn: console.warn,
  error: console.error,
  debug: console.debug,
};

// Helper to format console arguments
const formatArgs = (args: any[]): string => {
  return args
    .map((arg) => {
      if (typeof arg === "object") {
        try {
          return JSON.stringify(arg);
        } catch {
          return String(arg);
        }
      }
      return String(arg);
    })
    .join(" ");
};

console.log = (...args: any[]) => logger.info(formatArgs(args));
console.info = (...args: any[]) => logger.info(formatArgs(args));
console.warn = (...args: any[]) => logger.warn(formatArgs(args));
console.error = (...args: any[]) => logger.error(formatArgs(args));
console.debug = (...args: any[]) => logger.debug(formatArgs(args));

// Export original console methods if needed for direct access
export const nativeConsole = originalConsole;

// Export the logger
export default logger;

/**
 * Usage Examples:
 *
 * import logger from "./logger";
 *
 * // Direct winston usage (preferred for structured logging with metadata)
 * logger.error("Error message", { error: err, context: "BattleServer" });
 * logger.warn("Warning message", { userId: "123", action: "draw" });
 * logger.info("Info message", { battleId: "abc", phase: "setup" });
 * logger.http("GET /api/battle/:id", { statusCode: 200, duration: 45 });
 * logger.debug("Debug message", { state: battleState, turn: 3 });
 *
 * // Console methods are automatically routed through winston
 * console.log("This goes through logger.info");
 * console.warn("This goes through logger.warn");
 * console.error("This goes through logger.error");
 *
 * // Access native console if needed (bypasses winston)
 * import { nativeConsole } from "./logger";
 * nativeConsole.log("Direct console output");
 */
