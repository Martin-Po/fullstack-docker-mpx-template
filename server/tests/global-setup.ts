import pg from 'pg'

// Corre una vez antes de todos los tests. Crea la base de prueba (<nombre>_test)
// si no existe y le aplica las migraciones. Los tests nunca tocan la base de desarrollo.
export default async function setup() {
  process.env.NODE_ENV = 'test'
  const { default: config } = await import('../src/utils/config.ts')

  // Para crear una base hay que conectarse a otra: la "postgres" existe siempre
  const client = new pg.Client({
    host: config.DB_HOST,
    port: config.DB_PORT,
    user: config.DB_USER,
    password: config.DB_PASSWORD,
    database: 'postgres',
  })

  try {
    await client.connect()
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new Error(`Los tests necesitan el Postgres de desarrollo (${config.DB_HOST}:${config.DB_PORT}): ${message}`, {
      cause: error,
    })
  }

  const exists = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [config.DB_NAME])
  if (exists.rowCount === 0) {
    // El nombre no puede ir como $1 en CREATE DATABASE; config ya validó que es seguro
    await client.query(`CREATE DATABASE "${config.DB_NAME}"`)
  }
  await client.end()

  const { default: migrate } = await import('../src/utils/migrate.ts')
  const { pool } = await import('../src/utils/db.ts')
  await migrate()
  await pool.end()
}
