/**
 * REL-07 — Structured logging.
 *
 * JSON-structured logger with log levels. Outputs to console in development;
 * designed to be forwarded to a log aggregator in production.
 */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error'

interface LogContext {
  [key: string]: unknown
}

interface LogEntry {
  level: LogLevel
  message: string
  timestamp: string
  context?: LogContext
}

const LEVEL_ORDER: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
}

let currentLevel: LogLevel = 'info'

/**
 * Set the minimum log level. Messages below this level are suppressed.
 */
export function setLogLevel(level: LogLevel): void {
  currentLevel = level
}

/**
 * Log a structured entry as JSON to console.
 */
function log(level: LogLevel, message: string, context?: LogContext): void {
  if (LEVEL_ORDER[level] < LEVEL_ORDER[currentLevel]) return

  const entry: LogEntry = {
    level,
    message,
    timestamp: new Date().toISOString(),
    ...(context ? { context } : {}),
  }

  const output = JSON.stringify(entry)
  switch (level) {
    case 'error':
      console.error(output)
      break
    case 'warn':
      console.warn(output)
      break
    default:
    case 'info':
    case 'debug':
      console.log(output)
      break
  }
}

/**
 * Debug-level log.
 */
export function debug(message: string, context?: LogContext): void {
  log('debug', message, context)
}

/**
 * Info-level log.
 */
export function info(message: string, context?: LogContext): void {
  log('info', message, context)
}

/**
 * Warn-level log.
 */
export function warn(message: string, context?: LogContext): void {
  log('warn', message, context)
}

/**
 * Error-level log.
 */
export function error(message: string, context?: LogContext): void {
  log('error', message, context)
}

/**
 * Create a scoped logger with default context fields.
 */
export function createLogger(defaultContext: LogContext) {
  return {
    debug: (message: string, context?: LogContext) => debug(message, { ...defaultContext, ...context }),
    info: (message: string, context?: LogContext) => info(message, { ...defaultContext, ...context }),
    warn: (message: string, context?: LogContext) => warn(message, { ...defaultContext, ...context }),
    error: (message: string, context?: LogContext) => error(message, { ...defaultContext, ...context }),
  }
}
