// Genera los secretos locales en secrets/, con valores aleatorios.
//
//   npm run setup               crea los que falten (nunca pisa uno que existe)
//   npm run setup -- --rotar    genera valores nuevos para todos
//
// Solo para tu PC. En la Pi los secretos los genera nueva-app, con valores propios.
import crypto from 'node:crypto'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'

// Los secretos que usa la app. Un módulo nuevo que necesite uno lo agrega acá.
const SECRETS = ['db_password']

const dir = fileURLToPath(new URL('../secrets/', import.meta.url))
const rotate = process.argv.includes('--rotar')

fs.mkdirSync(dir, { recursive: true })

for (const name of SECRETS) {
  const file = `${dir}${name}.txt`
  const exists = fs.existsSync(file)

  if (exists && !rotate) {
    console.log(`= ${name}: ya existe, no se toca`)
    continue
  }

  // 32 caracteres aleatorios: letras, números, - y _ (nada que haya que escapar)
  const value = crypto.randomBytes(24).toString('base64url')
  fs.writeFileSync(file, value, { mode: 0o600 })
  console.log(`+ ${name}: ${exists ? 'rotado' : 'creado'}`)
}

if (rotate) {
  console.log('')
  console.log('Ojo: si la base local ya existía, sigue con la contraseña anterior,')
  console.log('porque Postgres la toma solo la primera vez. Para que use la nueva:')
  console.log('  docker compose down -v   (borra los datos locales)')
  console.log('  npm run dev')
}
