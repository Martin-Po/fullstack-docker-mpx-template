import crypto from 'node:crypto'

// Los pases para entrar sin escribir la contraseña: los pide otro programa de confianza por la
// entrada interna (ver controllers/interno.ts) y los usa el navegador en /api/entrar. Sirven una
// sola vez y por un minuto, así que alcanza con tenerlos en memoria.
const DURACION_MS = 60 * 1000

export interface Pase {
  username: string
  // Si la sesión sigue después de cerrar el navegador
  recordar: boolean
}

const pases = new Map<string, Pase & { vence: number }>()

const crear = (pase: Pase): string => {
  const ahora = Date.now()
  for (const [codigo, { vence }] of pases) {
    if (vence <= ahora) {
      pases.delete(codigo)
    }
  }
  const codigo = crypto.randomBytes(32).toString('base64url')
  pases.set(codigo, { ...pase, vence: ahora + DURACION_MS })
  return codigo
}

// Devuelve de quién es y lo gasta. undefined si no existe, venció o ya se usó.
const gastar = (codigo: string): Pase | undefined => {
  const pase = pases.get(codigo)
  pases.delete(codigo)
  return pase && pase.vence > Date.now() ? { username: pase.username, recordar: pase.recordar } : undefined
}

export default { crear, gastar }
