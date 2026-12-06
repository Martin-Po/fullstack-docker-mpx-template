import { pool } from '../utils/db.ts'

// Una nota como sale de la base
export interface Nota {
  id: number
  titulo: string
  contenido: string
  importante: boolean
  fecha_alta: Date
  fecha_modificacion: Date | null
}

// Lo que se carga al crear o modificar una nota. El resto lo pone la base.
export interface NotaInput {
  titulo: string
  contenido: string
  importante: boolean
}

// Las columnas que se devuelven. Es una constante del código, no viene del usuario,
// así que se puede poner en el SQL; los datos van siempre como $1, $2...
const COLUMNS = 'id, titulo, contenido, importante, fecha_alta, fecha_modificacion'

const getAll = async (): Promise<Nota[]> => {
  const result = await pool.query<Nota>(`SELECT ${COLUMNS} FROM notas ORDER BY fecha_alta DESC, id DESC`)
  return result.rows
}

// Devuelve undefined si no existe
const getById = async (id: number): Promise<Nota | undefined> => {
  const result = await pool.query<Nota>(`SELECT ${COLUMNS} FROM notas WHERE id = $1`, [id])
  return result.rows[0]
}

const create = async (nota: NotaInput): Promise<Nota> => {
  const result = await pool.query<Nota>(
    `INSERT INTO notas (titulo, contenido, importante)
     VALUES ($1, $2, $3)
     RETURNING ${COLUMNS}`,
    [nota.titulo, nota.contenido, nota.importante],
  )
  // INSERT ... RETURNING siempre devuelve la fila creada
  return result.rows[0] as Nota
}

// Devuelve undefined si no existe. La fecha de modificación la pone la base,
// solo si algo cambió (migración 004).
const update = async (id: number, nota: NotaInput): Promise<Nota | undefined> => {
  const result = await pool.query<Nota>(
    `UPDATE notas
     SET titulo = $2, contenido = $3, importante = $4
     WHERE id = $1
     RETURNING ${COLUMNS}`,
    [id, nota.titulo, nota.contenido, nota.importante],
  )
  return result.rows[0]
}

// Devuelve false si no existía
const remove = async (id: number): Promise<boolean> => {
  const result = await pool.query('DELETE FROM notas WHERE id = $1', [id])
  return result.rowCount === 1
}

export default { getAll, getById, create, update, remove }
