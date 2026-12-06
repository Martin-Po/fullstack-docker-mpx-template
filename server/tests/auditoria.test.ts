import { describe, test, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import { pool } from '../src/utils/db.ts'

// Se prueban las funciones de auditoría (migración 004) sobre tablas de prueba,
// conectadas igual que lo van a estar las tablas de la app.
interface Cambio {
  tabla: string
  registro_id: string
  accion: string
  antes: Record<string, unknown> | null
  despues: Record<string, unknown> | null
}

const historial = async (tabla: string) => {
  const result = await pool.query<Cambio>(
    'SELECT tabla, registro_id, accion, antes, despues FROM historial_cambios WHERE tabla = $1 ORDER BY id',
    [tabla],
  )
  return result.rows
}

const fechaModificacion = async (id: number) => {
  const result = await pool.query<{ fecha_modificacion: Date | null }>(
    'SELECT fecha_modificacion FROM prueba_auditoria WHERE id = $1',
    [id],
  )
  return result.rows[0]?.fecha_modificacion
}

const borrarTodo = async () => {
  await pool.query('DROP TABLE IF EXISTS prueba_auditoria, prueba_auditoria_union, prueba_auditoria_sin_clave')
  await pool.query("DELETE FROM historial_cambios WHERE tabla LIKE 'prueba_auditoria%'")
}

beforeAll(async () => {
  await borrarTodo()
  await pool.query(`
    CREATE TABLE prueba_auditoria (
      id                  SERIAL PRIMARY KEY,
      nombre              TEXT NOT NULL,
      fecha_alta          TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      fecha_modificacion  TIMESTAMPTZ DEFAULT NULL
    );
    CREATE TRIGGER prueba_auditoria_fecha_modificacion BEFORE UPDATE ON prueba_auditoria
      FOR EACH ROW EXECUTE FUNCTION poner_fecha_modificacion();
    CREATE TRIGGER prueba_auditoria_historial AFTER INSERT OR UPDATE OR DELETE ON prueba_auditoria
      FOR EACH ROW EXECUTE FUNCTION registrar_cambio('id');

    CREATE TABLE prueba_auditoria_union (
      a  INTEGER NOT NULL,
      b  INTEGER NOT NULL,
      PRIMARY KEY (a, b)
    );
    CREATE TRIGGER prueba_auditoria_union_historial AFTER INSERT OR UPDATE OR DELETE ON prueba_auditoria_union
      FOR EACH ROW EXECUTE FUNCTION registrar_cambio('a', 'b');

    CREATE TABLE prueba_auditoria_sin_clave (id SERIAL PRIMARY KEY);
    CREATE TRIGGER prueba_auditoria_sin_clave_historial AFTER INSERT ON prueba_auditoria_sin_clave
      FOR EACH ROW EXECUTE FUNCTION registrar_cambio();
  `)
})

beforeEach(async () => {
  await pool.query('TRUNCATE prueba_auditoria RESTART IDENTITY')
  await pool.query('TRUNCATE prueba_auditoria_union')
  await pool.query("DELETE FROM historial_cambios WHERE tabla LIKE 'prueba_auditoria%'")
})

afterAll(async () => {
  await borrarTodo()
  await pool.end()
})

const crear = async (nombre: string) => {
  const result = await pool.query<{ id: number }>('INSERT INTO prueba_auditoria (nombre) VALUES ($1) RETURNING id', [nombre])
  return result.rows[0]!.id
}

describe('historial de cambios', () => {
  test('un alta queda registrada con la fila nueva', async () => {
    const id = await crear('Ejemplo')

    const cambios = await historial('prueba_auditoria')
    expect(cambios).toHaveLength(1)
    expect(cambios[0]).toMatchObject({ registro_id: String(id), accion: 'alta', antes: null })
    expect(cambios[0]?.despues).toMatchObject({ id, nombre: 'Ejemplo' })
  })

  test('un cambio queda registrado con cómo estaba y cómo quedó', async () => {
    const id = await crear('EJEMPLO')
    await pool.query('UPDATE prueba_auditoria SET nombre = $2 WHERE id = $1', [id, 'Ejemplo'])

    const cambios = await historial('prueba_auditoria')
    expect(cambios.map((c) => c.accion)).toEqual(['alta', 'cambio'])
    expect(cambios[1]?.antes).toMatchObject({ nombre: 'EJEMPLO' })
    expect(cambios[1]?.despues).toMatchObject({ nombre: 'Ejemplo' })
  })

  test('un UPDATE que no cambia nada no deja registro', async () => {
    const id = await crear('Ejemplo')
    await pool.query('UPDATE prueba_auditoria SET nombre = nombre WHERE id = $1', [id])

    const cambios = await historial('prueba_auditoria')
    expect(cambios.map((c) => c.accion)).toEqual(['alta'])
  })

  test('un borrado queda registrado con cómo estaba la fila', async () => {
    const id = await crear('Ejemplo')
    await pool.query('DELETE FROM prueba_auditoria WHERE id = $1', [id])

    const cambios = await historial('prueba_auditoria')
    expect(cambios.map((c) => c.accion)).toEqual(['alta', 'borrado'])
    expect(cambios[1]).toMatchObject({ registro_id: String(id), despues: null })
    expect(cambios[1]?.antes).toMatchObject({ nombre: 'Ejemplo' })
  })

  test('con una clave compuesta, el registro une los valores con «:»', async () => {
    await pool.query('INSERT INTO prueba_auditoria_union (a, b) VALUES (7, 21)')

    const cambios = await historial('prueba_auditoria_union')
    expect(cambios).toHaveLength(1)
    expect(cambios[0]).toMatchObject({ registro_id: '7:21', accion: 'alta' })
  })

  test('si el trigger no dice cuál es la clave, el alta falla en vez de registrar mal', async () => {
    await expect(pool.query('INSERT INTO prueba_auditoria_sin_clave DEFAULT VALUES')).rejects.toThrow(
      /registrar_cambio necesita la columna/,
    )
  })
})

describe('fecha de modificación', () => {
  test('una fila recién creada no tiene fecha de modificación', async () => {
    const id = await crear('Ejemplo')

    expect(await fechaModificacion(id)).toBeNull()
  })

  test('al editar la fila, se pone sola', async () => {
    const id = await crear('EJEMPLO')
    await pool.query('UPDATE prueba_auditoria SET nombre = $2 WHERE id = $1', [id, 'Ejemplo'])

    expect(await fechaModificacion(id)).toBeInstanceOf(Date)
  })

  test('si la edición no cambia nada, no se toca', async () => {
    const id = await crear('Ejemplo')
    await pool.query('UPDATE prueba_auditoria SET nombre = nombre WHERE id = $1', [id])

    expect(await fechaModificacion(id)).toBeNull()
  })
})
