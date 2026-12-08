import { describe, test, expect, beforeEach, afterAll } from 'vitest'
import usuarios from '../src/models/usuarios.ts'
import type { Rol, UsuarioInput } from '../src/models/usuarios.ts'
import { esRepetido, pool } from '../src/utils/db.ts'

// Cada test arranca con la tabla vacía. CASCADE: también vacía sesiones, que depende de usuarios.
beforeEach(async () => {
  await pool.query('TRUNCATE usuarios RESTART IDENTITY CASCADE')
})

afterAll(async () => {
  await pool.end()
})

// El hash es un texto cualquiera: acá se prueba el modelo, no las contraseñas
const crear = (username: string, extra: Partial<UsuarioInput> = {}) =>
  usuarios.create({ username, nombre: 'Ana', apellido: '', rol: 'usuario', passwordHash: 'hash-de-prueba', ...extra })

describe('create', () => {
  test('crea un usuario y no devuelve el hash', async () => {
    const usuario = await crear('ana')

    expect(usuario).toMatchObject({ id: 1, username: 'ana', nombre: 'Ana', apellido: '', rol: 'usuario', fecha_baja: null })
    expect(usuario.fecha_alta).toBeInstanceOf(Date)
    expect(usuario).not.toHaveProperty('password_hash')
  })

  test('guarda el usuario en minúscula y lo encuentra escrito como sea', async () => {
    const usuario = await crear('Ana')

    expect(usuario.username).toBe('ana')
    expect(await usuarios.getByUsername('ANA')).toMatchObject({ id: usuario.id })
  })

  test('un usuario repetido da un error claro', async () => {
    await crear('ana')
    await expect(crear('ANA')).rejects.toThrow('el usuario ana ya existe')
  })

  test('la base rechaza usuarios con caracteres inválidos y roles que no existen', async () => {
    await expect(crear('a b')).rejects.toThrow()
    await expect(crear('ab')).rejects.toThrow()
    await expect(crear('ana', { rol: 'jefe' as unknown as Rol })).rejects.toThrow()

    const { rows } = await pool.query('SELECT COUNT(*)::int AS cantidad FROM usuarios')
    expect(rows[0].cantidad).toBe(0)
  })
})

describe('esRepetido', () => {
  // El error tal como lo tira pg, sin pasar por el modelo
  const insertar = (username: string) =>
    pool
      .query("INSERT INTO usuarios (username, nombre, password_hash) VALUES ($1, 'Ana', 'hash-de-prueba')", [username])
      .catch((error: unknown) => error)

  test('reconoce un valor repetido y, si se le pide, en qué restricción', async () => {
    await crear('ana')
    const error = await insertar('ana')

    expect(esRepetido(error)).toBe(true)
    expect(esRepetido(error, 'usuarios_username_key')).toBe(true)
    expect(esRepetido(error, 'otra_restriccion')).toBe(false)
  })

  test('otros errores no son un valor repetido', async () => {
    // Un CHECK que no se cumple es otro código (23514)
    expect(esRepetido(await insertar('a b'))).toBe(false)
    expect(esRepetido(new Error('otra cosa'))).toBe(false)
    expect(esRepetido(undefined)).toBe(false)
  })
})

describe('getAll y getByUsername', () => {
  test('getAll los ordena por usuario', async () => {
    await crear('zoe')
    await crear('ana')

    const lista = await usuarios.getAll()
    expect(lista.map((usuario) => usuario.username)).toEqual(['ana', 'zoe'])
  })

  test('getByUsername devuelve undefined si no existe', async () => {
    expect(await usuarios.getByUsername('nadie')).toBeUndefined()
  })
})

describe('setPassword', () => {
  test('cambia el hash, y devuelve false si el usuario no existe', async () => {
    await crear('ana')

    expect(await usuarios.setPassword('ana', 'otro-hash')).toBe(true)
    const { rows } = await pool.query("SELECT password_hash FROM usuarios WHERE username = 'ana'")
    expect(rows[0].password_hash).toBe('otro-hash')

    expect(await usuarios.setPassword('nadie', 'x')).toBe(false)
  })
})

describe('darDeBaja y darDeAlta', () => {
  test('la baja pone la fecha y el alta la saca, una vez cada una', async () => {
    await crear('ana')

    const deBaja = await usuarios.darDeBaja('ana')
    expect(deBaja?.fecha_baja).toBeInstanceOf(Date)
    expect(await usuarios.darDeBaja('ana')).toBeUndefined()

    const deAlta = await usuarios.darDeAlta('ana')
    expect(deAlta?.fecha_baja).toBeNull()
    expect(await usuarios.darDeAlta('ana')).toBeUndefined()
  })

  test('con un usuario que no existe devuelven undefined', async () => {
    expect(await usuarios.darDeBaja('nadie')).toBeUndefined()
    expect(await usuarios.darDeAlta('nadie')).toBeUndefined()
  })
})
