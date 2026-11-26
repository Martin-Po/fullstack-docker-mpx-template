import { Router } from 'express'
import type { QueryConfig } from 'pg'
import { pool } from '../utils/db.ts'
import logger from '../utils/logger.ts'

const healthRouter = Router()

// El health tiene que contestar rápido: si la base tarda más de 2 segundos, está caída.
// pg acepta query_timeout por consulta, pero a sus tipos les falta: por eso se agrega acá.
const healthQuery: QueryConfig & { query_timeout: number } = {
  text: 'SELECT 1',
  query_timeout: 2000,
}

// Para saber si la app está viva y llega a la base.
// Si la base no responde, devuelve 503 (servicio no disponible).
healthRouter.get('/', async (_request, response) => {
  try {
    await pool.query(healthQuery)
    response.json({ status: 'ok', db: 'ok' })
  } catch (error) {
    logger.warn('Health: la base no responde', { error: error instanceof Error ? error.message : String(error) })
    response.status(503).json({ status: 'error', db: 'unreachable' })
  }
})

export default healthRouter
