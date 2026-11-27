// Carga notas de ejemplo en la base de desarrollo, solo si la tabla está vacía.
// Uso: npm run db:seed
import { pool } from '../src/utils/db.ts'
import logger from '../src/utils/logger.ts'
import migrate from '../src/utils/migrate.ts'
import notas from '../src/models/notas.ts'

const EJEMPLOS = [
  { titulo: 'Bienvenida', contenido: 'Esta nota viene del seed de ejemplo.', importante: false },
  { titulo: 'Comprar café', contenido: '', importante: true },
  { titulo: 'Ideas', contenido: 'Una app para repartir equipos de fútbol parejos.', importante: false },
]

async function seed() {
  try {
    // Por si la app todavía no arrancó nunca y la tabla no existe
    await migrate()

    const result = await pool.query<{ cantidad: string }>('SELECT COUNT(*) AS cantidad FROM notas')
    const cantidad = Number(result.rows[0]?.cantidad)

    if (cantidad > 0) {
      logger.info(`La tabla notas ya tiene ${cantidad} registros: no cargo nada`)
    } else {
      for (const nota of EJEMPLOS) {
        await notas.create(nota)
      }
      logger.info(`Notas de ejemplo cargadas: ${EJEMPLOS.length}`)
    }

    await pool.end()
    process.exit(0)
  } catch (error) {
    logger.error('Error durante el seed', { error: error instanceof Error ? error.message : String(error) })
    process.exit(1)
  }
}

await seed()
