// Borra TODO lo de la base (tablas y datos) y la deja vacía.
// La próxima vez que arranca la app, las migraciones la vuelven a armar.
// Uso: npm run db:prune
import config from '../src/utils/config.ts'
import { pool } from '../src/utils/db.ts'
import logger from '../src/utils/logger.ts'

async function pruneDatabase() {
  // Nunca en la Pi
  if (config.NODE_ENV === 'production') {
    logger.error('db:prune no corre en producción')
    process.exit(1)
  }

  try {
    logger.warn(`Borrando todo el esquema public de la base ${config.DB_NAME}...`)
    await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;')
    logger.info('Base vacía. Reiniciá la app (o guardá cualquier archivo) para que vuelva a migrar.')

    await pool.end()
    process.exit(0)
  } catch (error) {
    logger.error('Error durante el prune', { error: error instanceof Error ? error.message : String(error) })
    process.exit(1)
  }
}

await pruneDatabase()
