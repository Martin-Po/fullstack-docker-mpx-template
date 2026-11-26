import type { Request, Response, NextFunction } from 'express'
import config from './config.ts'
import logger from './logger.ts'

// Registra cada petición cuando termina, con su estado y cuánto tardó.
// No registra el body ni los headers: pueden traer contraseñas o tokens.
const requestLogger = (request: Request, response: Response, next: NextFunction) => {
  const start = Date.now()
  response.on('finish', () => {
    logger.info('Petición', {
      method: request.method,
      path: request.originalUrl.split('?')[0],
      status: response.statusCode,
      ms: Date.now() - start,
    })
  })
  next()
}

const unknownEndpoint = (request: Request, response: Response) => {
  logger.warn(`Endpoint desconocido: ${request.method} ${request.originalUrl}`)
  response.status(404).json({ error: 'unknown endpoint' })
}

// Errores que ya traen un código 4xx, por ejemplo un JSON mal formado en el body
const clientErrorStatus = (error: unknown): number | undefined => {
  if (typeof error === 'object' && error !== null && 'status' in error) {
    const status = error.status
    if (typeof status === 'number' && status >= 400 && status < 500) {
      return status
    }
  }
  return undefined
}

// Toda ruta que falla termina acá. Express 5 ya manda acá los errores de las rutas async.
const errorHandler = (error: unknown, request: Request, response: Response, _next: NextFunction) => {
  const status = clientErrorStatus(error)
  if (status && error instanceof Error) {
    response.status(status).json({ error: error.message })
    return
  }

  logger.error(`Error en ${request.method} ${request.originalUrl}`, {
    error: error instanceof Error ? error.stack : String(error),
  })

  // Al cliente nunca le llegan detalles internos, salvo en desarrollo
  const message =
    config.NODE_ENV === 'development' && error instanceof Error
      ? error.message
      : 'Something went wrong in the server'

  response.status(500).json({ error: message })
}

export default {
  requestLogger,
  unknownEndpoint,
  errorHandler,
}
