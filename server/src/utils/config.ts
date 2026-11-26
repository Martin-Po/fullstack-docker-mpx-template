import fs from 'node:fs'
import path from 'node:path'
import { z } from 'zod'

// app.env (en la raíz del repo) tiene el nombre de la app.
// Una variable de entorno con el mismo nombre lo pisa.
const appEnvPath = path.resolve(import.meta.dirname, '../../../app.env')
if (fs.existsSync(appEnvPath)) {
  process.loadEnvFile(appEnvPath)
}

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  APP_NAME: z.string().regex(/^[a-z0-9-]+$/, 'solo minúsculas, números y guiones'),
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug']).optional(),
})

// Si falta algo o tiene un valor inválido, la app no arranca y dice qué es.
const result = schema.safeParse(process.env)
if (!result.success) {
  throw new Error(`Configuración inválida:\n${z.prettifyError(result.error)}`)
}

const env = result.data

const config = {
  NODE_ENV: env.NODE_ENV,
  PORT: env.PORT,
  APP_NAME: env.APP_NAME,
  // Toda la app vive bajo /<APP_NAME>, igual en local y en la Pi
  BASE_PATH: `/${env.APP_NAME}`,
  LOG_LEVEL: env.LOG_LEVEL ?? (env.NODE_ENV === 'development' ? 'debug' : 'info'),
}

export default config
