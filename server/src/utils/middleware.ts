import crypto from 'node:crypto'
import type { Request, Response, NextFunction } from 'express'
import { z } from 'zod'
import config from './config.ts'
import cookie from './cookie.ts'
import logger from './logger.ts'
import sesiones from '../models/sesiones.ts'
import type { Usuario } from '../models/usuarios.ts'

// Lo que agrega sesionExtractor a cada pedido con una sesión vigente
declare module 'express-serve-static-core' {
  interface Request {
    usuario?: Usuario
    sesionToken?: string
  }
}

// Registra cada petición cuando termina, con su estado y cuánto tardó.
// No registra el body ni los headers: pueden traer contraseñas o tokens.
const requestLogger = (request: Request, response: Response, next: NextFunction) => {
  const start = Date.now()
  response.on('finish', () => {
    const path = request.originalUrl.split('?')[0]
    // Docker consulta el health cada 30 segundos: si da bien, solo se ve en desarrollo
    const healthOk = path === `${config.BASE_PATH}/api/health` && response.statusCode === 200
    logger.log(healthOk ? 'debug' : 'info', 'Petición', {
      method: request.method,
      path,
      status: response.statusCode,
      ms: Date.now() - start,
    })
  })
  next()
}

// Si el pedido trae la cookie de una sesión vigente, deja el usuario en request.usuario.
// No rechaza nada: de eso se encarga requerirSesion.
const sesionExtractor = async (request: Request, response: Response, next: NextFunction) => {
  const token = cookie.leer(request)
  if (token) {
    const sesion = await sesiones.usar(token)
    if (sesion) {
      request.usuario = sesion.usuario
      request.sesionToken = token
      if (sesion.renovada) {
        cookie.poner(request, response, token)
        cookie.avisar(request, response, token, sesion.usuario.username)
      }
    } else {
      // Vencida, cerrada o de un usuario dado de baja: que el navegador deje de mandarla
      cookie.borrar(request, response)
      cookie.borrarAviso(request, response)
    }
  }
  next()
}

// Corta el pedido con 401 si no hay sesión. Todo lo que se monta después queda protegido.
const requerirSesion = (request: Request, response: Response, next: NextFunction) => {
  if (!request.usuario) {
    response.status(401).json({ error: 'login required' })
    return
  }
  next()
}

// Para las rutas que solo puede usar un admin: router.delete('/:id', middleware.soloAdmin, ...)
const soloAdmin = (request: Request, response: Response, next: NextFunction) => {
  if (request.usuario?.rol !== 'admin') {
    response.status(403).json({ error: 'admin only' })
    return
  }
  next()
}

// Para la entrada de otro programa (ver app.ts): la clave va en el header X-Clave-Interna.
// Se comparan los hashes, que miden siempre lo mismo, y en tiempo constante: así lo que
// tarda no da pistas.
const requerirClaveInterna = (clave: string) => {
  const sha256 = (texto: string) => crypto.createHash('sha256').update(texto).digest()
  const esperada = sha256(clave)
  return (request: Request, response: Response, next: NextFunction) => {
    if (!crypto.timingSafeEqual(sha256(request.get('X-Clave-Interna') ?? ''), esperada)) {
      logger.warn(`Clave interna incorrecta: ${request.method} ${request.originalUrl}`)
      response.status(403).json({ error: 'clave interna incorrecta' })
      return
    }
    next()
  }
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
  // Datos inválidos en un body validado con zod: dice qué campo falló y por qué
  if (error instanceof z.ZodError) {
    response.status(400).json({
      error: 'validation failed',
      details: error.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message })),
    })
    return
  }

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
  sesionExtractor,
  requerirSesion,
  soloAdmin,
  requerirClaveInterna,
  unknownEndpoint,
  errorHandler,
}
