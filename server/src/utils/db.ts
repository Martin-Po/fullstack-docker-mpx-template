import pg from 'pg'
import config from './config.ts'
import logger from './logger.ts'

const pool = new pg.Pool({
  host: config.DB_HOST,
  port: config.DB_PORT,
  database: config.DB_NAME,
  user: config.DB_USER,
  password: config.DB_PASSWORD,
  max: 10, // Conexiones simultáneas como máximo
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
  // Si la base deja de contestar con la conexión abierta, una consulta esperaría
  // para siempre. Así falla a los 10 segundos y el pedido no queda colgado.
  query_timeout: 10000,
})

// Si se cae una conexión que no se estaba usando (por ejemplo, se reinició la base),
// lo registra en vez de tirar la app. El pool abre otra la próxima vez.
pool.on('error', (error) => {
  logger.error('Error en una conexión inactiva de la base', { error: error.message })
})

// Al arrancar, espera a que la base esté lista: en Docker puede tardar unos segundos.
const waitForDb = async (retries = 10, delay = 3000) => {
  for (let attempt = 1; ; attempt++) {
    try {
      await pool.query('SELECT 1')
      logger.info(`Conexión a PostgreSQL exitosa (${config.DB_NAME} en ${config.DB_HOST})`)
      return
    } catch (error) {
      if (attempt >= retries) {
        throw error
      }
      const message = error instanceof Error ? error.message : String(error)
      logger.warn(`No se pudo conectar a la base: ${message}. Reintento en ${delay / 1000} s (${attempt} de ${retries})`)
      await new Promise((resolve) => setTimeout(resolve, delay))
    }
  }
}

// Si una consulta falló por un valor repetido en una columna UNIQUE (23505 es el código
// de Postgres). Con restriccion, solo si fue en esa: por ejemplo 'usuarios_username_key'
// (Postgres la llama <tabla>_<columna>_key si no se le da otro nombre).
// Uso: catch (error) { if (esRepetido(error)) throw new Error('ya existe', { cause: error }) }
const esRepetido = (error: unknown, restriccion?: string) =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  error.code === '23505' &&
  (restriccion === undefined || ('constraint' in error && error.constraint === restriccion))

export { pool, waitForDb, esRepetido }
