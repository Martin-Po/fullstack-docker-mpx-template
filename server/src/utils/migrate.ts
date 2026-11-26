import fs from 'node:fs'
import path from 'node:path'
import { pool } from './db.ts'
import logger from './logger.ts'

// Las migraciones son archivos .sql en server/migrations, con un número adelante
// para el orden: 001_notas.sql, 002_agregar_campo.sql... Una vez aplicada, una
// migración no se edita: para cambiar algo se agrega otra.
const MIGRATIONS_DIR = path.resolve(import.meta.dirname, '../../migrations')

// Un número cualquiera que identifica el bloqueo de las migraciones
const LOCK_ID = 4815162342

const migrate = async (dir = MIGRATIONS_DIR) => {
  const client = await pool.connect()
  try {
    // Si dos copias de la app arrancan a la vez, la segunda espera acá a que termine la primera
    await client.query('SELECT pg_advisory_lock($1)', [LOCK_ID])

    // Acá se anota qué migraciones ya se aplicaron
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name        TEXT PRIMARY KEY,
        applied_at  TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `)
    if (!fs.existsSync(dir)) {
      logger.info('No hay carpeta de migraciones')
      return
    }

    const result = await client.query<{ name: string }>('SELECT name FROM schema_migrations')
    const applied = new Set(result.rows.map((row) => row.name))

    const pending = fs
      .readdirSync(dir)
      .filter((file) => file.endsWith('.sql') && !applied.has(file))
      .sort()

    for (const file of pending) {
      const sql = fs.readFileSync(path.join(dir, file), 'utf8')
      logger.info(`Aplicando migración ${file}`)

      // Cada migración va entera o no va: si falla, no queda a medias
      try {
        await client.query('BEGIN')
        await client.query(sql)
        await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file])
        await client.query('COMMIT')
      } catch (error) {
        await client.query('ROLLBACK')
        const message = error instanceof Error ? error.message : String(error)
        throw new Error(`Falló la migración ${file}: ${message}`, { cause: error })
      }
    }

    logger.info(
      pending.length === 0
        ? 'La base está al día, no hay migraciones pendientes'
        : `Migraciones aplicadas: ${pending.length}`,
    )
  } finally {
    await client.query('SELECT pg_advisory_unlock($1)', [LOCK_ID])
    client.release()
  }
}

export default migrate
