import crypto from 'node:crypto'
import config from '../utils/config.ts'
import { pool } from '../utils/db.ts'
import type { Usuario } from './usuarios.ts'

// La sesión vence a los días sin usarla que diga SESION_DIAS (app.env). Mientras se usa, se renueva.
export const DURACION_MS = config.SESION_DIAS * 24 * 60 * 60 * 1000
// Para no escribir en la base en cada pedido, se renueva como mucho una vez por hora
const RENOVAR_CADA_MS = 60 * 60 * 1000

// La base guarda el hash del código, nunca el código: si alguien copiara la tabla, no
// podría usar esas sesiones. Alcanza con SHA-256 (rápido), porque el código es largo y
// al azar: no hay nada que adivinar, a diferencia de una contraseña.
const hashToken = (token: string) => crypto.createHash('sha256').update(token).digest('hex')

// Las columnas del usuario, con el alias de la tabla (u) porque la consulta junta dos
const USUARIO_COLUMNS = 'u.id, u.username, u.nombre, u.apellido, u.rol, u.fecha_alta, u.fecha_baja'

// Las sesiones que no siguen después de cerrar el navegador llevan esta marca en el código. Así se
// sabe al renovar la cookie, sin guardarlo en la base. La marca es parte del código: sin ella, no vale.
const CORTA = 'corta.'
export const seRecuerda = (token: string) => !token.startsWith(CORTA)

// Crea una sesión y devuelve el código para la cookie. recordar: si sigue después de cerrar el
// navegador.
const crear = async (usuarioId: number, recordar = true): Promise<string> => {
  const token = (recordar ? '' : CORTA) + crypto.randomBytes(32).toString('base64url')
  await pool.query(
    `INSERT INTO sesiones (token_hash, usuario_id, vence)
     VALUES ($1, $2, CURRENT_TIMESTAMP + make_interval(secs => $3))`,
    [hashToken(token), usuarioId, DURACION_MS / 1000],
  )
  return token
}

// Devuelve el usuario de una sesión vigente, o undefined si no existe, venció o el
// usuario está dado de baja. Si hace más de una hora que no se renovaba, la extiende
// y avisa con renovada: true, para renovar también la cookie.
const usar = async (token: string): Promise<{ usuario: Usuario; renovada: boolean } | undefined> => {
  const hash = hashToken(token)
  const result = await pool.query<Usuario & { vence: Date }>(
    `SELECT ${USUARIO_COLUMNS}, s.vence
     FROM sesiones s JOIN usuarios u ON u.id = s.usuario_id
     WHERE s.token_hash = $1 AND s.vence > CURRENT_TIMESTAMP AND u.fecha_baja IS NULL`,
    [hash],
  )
  const fila = result.rows[0]
  if (!fila) {
    return undefined
  }

  const { vence, ...usuario } = fila
  const renovada = vence.getTime() - Date.now() < DURACION_MS - RENOVAR_CADA_MS
  if (renovada) {
    await pool.query('UPDATE sesiones SET vence = CURRENT_TIMESTAMP + make_interval(secs => $2) WHERE token_hash = $1', [
      hash,
      DURACION_MS / 1000,
    ])
  }
  return { usuario, renovada }
}

// Salir: borra la sesión de este dispositivo
const borrar = async (token: string): Promise<void> => {
  await pool.query('DELETE FROM sesiones WHERE token_hash = $1', [hashToken(token)])
}

// Cierra todas las sesiones de un usuario. Devuelve cuántas había.
const borrarDeUsuario = async (usuarioId: number): Promise<number> => {
  const result = await pool.query('DELETE FROM sesiones WHERE usuario_id = $1', [usuarioId])
  return result.rowCount ?? 0
}

// Las vencidas no sirven para nada: se limpian en cada login
const limpiarVencidas = async (): Promise<void> => {
  await pool.query('DELETE FROM sesiones WHERE vence <= CURRENT_TIMESTAMP')
}

export default { crear, usar, borrar, borrarDeUsuario, limpiarVencidas }
