// Logger del front: igual que console, con el nivel adelante.
// debug se ve solo en desarrollo; info, warn y error, siempre.

type Level = 'debug' | 'info' | 'warn' | 'error'

const baseLog = (level: Level, ...args: unknown[]) => {
  if (level === 'debug' && !import.meta.env.DEV) {
    return
  }
  console[level](`[${level.toUpperCase()}]`, ...args)
}

export const logger = {
  debug: (...args: unknown[]) => baseLog('debug', ...args),
  info: (...args: unknown[]) => baseLog('info', ...args),
  warn: (...args: unknown[]) => baseLog('warn', ...args),
  error: (...args: unknown[]) => baseLog('error', ...args),
}
