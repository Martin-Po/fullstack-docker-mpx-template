import fs from 'node:fs'
import path from 'node:path'
import { z } from 'zod'

// Los mensajes de validación de zod, en castellano para toda la app
z.config(z.locales.es())

// app.env (en la raíz del repo) tiene el nombre de la app.
// Una variable de entorno con el mismo nombre lo pisa.
const appEnvPath = path.resolve(import.meta.dirname, '../../../app.env')
if (fs.existsSync(appEnvPath)) {
  process.loadEnvFile(appEnvPath)
}

// Lee un secreto del archivo que monta Docker en /run/secrets.
// Si el archivo no está (por ejemplo en los tests o en la CI), devuelve undefined.
const safeRead = (filePath: string): string | undefined => {
  try {
    return fs.readFileSync(filePath, 'utf8').trim()
  } catch {
    return undefined
  }
}

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  APP_NAME: z.string().regex(/^[a-z0-9-]+$/, 'solo minúsculas, números y guiones'),
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug']).optional(),
  // Login propio de la app: usuarios, sesión y pantalla para entrar
  LOGIN: z.enum(['si', 'no']).default('si'),
  // Cuántos días sin usarla dura la sesión del login. 400 es lo máximo que acepta un navegador.
  SESION_DIAS: z.coerce.number().int().min(1).max(400).default(7),
  // Opcional: con esta clave, otro programa de confianza maneja los usuarios (ver app.ts).
  // Sin ella, esa entrada no existe.
  CLAVE_INTERNA: z.string().min(32, 'la clave interna lleva al menos 32 caracteres').optional(),

  // Base de datos. El nombre y el usuario, si no se indican, son el de la app.
  DB_HOST: z.string().default('localhost'),
  DB_PORT: z.coerce.number().int().positive().default(5432),
  DB_NAME: z.string().optional(),
  DB_USER: z.string().optional(),
  DB_PASSWORD: z.string().min(1, 'falta la contraseña de la base (secrets/db_password.txt)'),

  // Carpeta del front compilado. Solo hace falta cambiarla en los tests.
  WEB_DIST: z.string().optional(),
})

// Si falta algo o tiene un valor inválido, la app no arranca y dice qué es.
const result = schema.safeParse({
  ...process.env,
  // Los secretos: primero el archivo, si no la variable de entorno
  DB_PASSWORD: safeRead('/run/secrets/db_password') ?? process.env.DB_PASSWORD,
  CLAVE_INTERNA: safeRead('/run/secrets/clave_interna') ?? process.env.CLAVE_INTERNA,
})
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
  LOGIN: env.LOGIN === 'si',
  SESION_DIAS: env.SESION_DIAS,
  CLAVE_INTERNA: env.CLAVE_INTERNA,

  DB_HOST: env.DB_HOST,
  DB_PORT: env.DB_PORT,
  // Los tests usan siempre otra base (<nombre>_test), para no tocar nunca la de desarrollo
  DB_NAME: (env.DB_NAME ?? env.APP_NAME) + (env.NODE_ENV === 'test' ? '_test' : ''),
  DB_USER: env.DB_USER ?? env.APP_NAME,
  DB_PASSWORD: env.DB_PASSWORD,

  // El front compilado: web/dist, en la raíz del repo y de la imagen
  WEB_DIST: path.resolve(env.WEB_DIST ?? path.join(import.meta.dirname, '../../../web/dist')),
}

export default config
