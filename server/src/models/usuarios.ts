import { pool } from '../utils/db.ts'

export type Rol = 'admin' | 'usuario'

// Un usuario como lo ve el resto de la app: sin el hash de la contraseña
export interface Usuario {
  id: number
  username: string
  nombre: string
  apellido: string
  rol: Rol
  fecha_alta: Date
  fecha_baja: Date | null
}

// Lo que se carga al crear un usuario. La contraseña llega ya convertida en hash.
export interface UsuarioInput {
  username: string
  nombre: string
  apellido: string
  rol: Rol
  passwordHash: string
}

// Las columnas que se devuelven: password_hash nunca sale de este archivo
const COLUMNS = 'id, username, nombre, apellido, rol, fecha_alta, fecha_baja'

// El username se guarda y se busca siempre en minúscula
const normalize = (username: string) => username.trim().toLowerCase()

const getAll = async (): Promise<Usuario[]> => {
  const result = await pool.query<Usuario>(`SELECT ${COLUMNS} FROM usuarios ORDER BY username`)
  return result.rows
}

// Devuelve undefined si no existe
const getByUsername = async (username: string): Promise<Usuario | undefined> => {
  const result = await pool.query<Usuario>(`SELECT ${COLUMNS} FROM usuarios WHERE username = $1`, [
    normalize(username),
  ])
  return result.rows[0]
}

// Solo para verificar el login: es la única función que devuelve el hash
const getForLogin = async (username: string): Promise<(Usuario & { password_hash: string }) | undefined> => {
  const result = await pool.query<Usuario & { password_hash: string }>(
    `SELECT ${COLUMNS}, password_hash FROM usuarios WHERE username = $1`,
    [normalize(username)],
  )
  return result.rows[0]
}

const create = async (usuario: UsuarioInput): Promise<Usuario> => {
  const username = normalize(usuario.username)
  try {
    const result = await pool.query<Usuario>(
      `INSERT INTO usuarios (username, nombre, apellido, rol, password_hash)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING ${COLUMNS}`,
      [username, usuario.nombre, usuario.apellido, usuario.rol, usuario.passwordHash],
    )
    return result.rows[0] as Usuario
  } catch (error) {
    // 23505 es el código de Postgres para un valor repetido en una columna UNIQUE
    if (error instanceof Error && 'code' in error && error.code === '23505') {
      throw new Error(`el usuario ${username} ya existe`, { cause: error })
    }
    throw error
  }
}

// Devuelve false si el usuario no existe
const setPassword = async (username: string, passwordHash: string): Promise<boolean> => {
  const result = await pool.query('UPDATE usuarios SET password_hash = $2 WHERE username = $1', [
    normalize(username),
    passwordHash,
  ])
  return result.rowCount === 1
}

// Devuelve undefined si no existe o si ya estaba dado de baja
const darDeBaja = async (username: string): Promise<Usuario | undefined> => {
  const result = await pool.query<Usuario>(
    `UPDATE usuarios SET fecha_baja = CURRENT_TIMESTAMP
     WHERE username = $1 AND fecha_baja IS NULL
     RETURNING ${COLUMNS}`,
    [normalize(username)],
  )
  return result.rows[0]
}

// Devuelve undefined si no existe o si no estaba dado de baja
const darDeAlta = async (username: string): Promise<Usuario | undefined> => {
  const result = await pool.query<Usuario>(
    `UPDATE usuarios SET fecha_baja = NULL
     WHERE username = $1 AND fecha_baja IS NOT NULL
     RETURNING ${COLUMNS}`,
    [normalize(username)],
  )
  return result.rows[0]
}

export default { getAll, getByUsername, getForLogin, create, setPassword, darDeBaja, darDeAlta }
