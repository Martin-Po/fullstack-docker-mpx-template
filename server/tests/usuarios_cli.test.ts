import { describe, test, expect, beforeEach, afterAll, vi } from 'vitest'
import { parseComando, ejecutar, ErrorDeUso } from '../src/usuarios-cli.ts'
import type { Comando } from '../src/usuarios-cli.ts'
import { verifyPassword } from '../src/utils/password.ts'
import { pool } from '../src/utils/db.ts'
import usuarios from '../src/models/usuarios.ts'
import sesiones from '../src/models/sesiones.ts'

afterAll(async () => {
  await pool.end()
})

describe('parseComando', () => {
  test('crear con todas las opciones', () => {
    expect(parseComando(['crear', 'Ana', '--nombre', ' Ana ', '--apellido', 'Pérez', '--admin'])).toEqual({
      accion: 'crear',
      username: 'ana',
      nombre: 'Ana',
      apellido: 'Pérez',
      rol: 'admin',
    })
  })

  test('crear sin --admin es usuario, y sin --apellido queda vacío', () => {
    expect(parseComando(['crear', 'juan', '--nombre', 'Juan'])).toEqual({
      accion: 'crear',
      username: 'juan',
      nombre: 'Juan',
      apellido: '',
      rol: 'usuario',
    })
  })

  test('las demás acciones', () => {
    expect(parseComando(['listar'])).toEqual({ accion: 'listar' })
    expect(parseComando(['clave', 'ana'])).toEqual({ accion: 'clave', username: 'ana' })
    expect(parseComando(['baja', 'ANA'])).toEqual({ accion: 'baja', username: 'ana' })
    expect(parseComando(['alta', 'ana'])).toEqual({ accion: 'alta', username: 'ana' })
  })

  test('sin acción, con ayuda o con --help muestra la ayuda', () => {
    for (const args of [[], ['ayuda'], ['--help'], ['-h'], ['crear', '-h']]) {
      expect(parseComando(args)).toEqual({ accion: 'ayuda' })
    }
  })

  test.each([
    [['crear', 'ana'], 'falta el nombre'],
    [['crear', '--nombre', 'Ana'], 'falta el usuario'],
    [['crear', 'a b', '--nombre', 'Ana'], 'el usuario lleva de 3 a 50 caracteres'],
    [['crear', 'ana', '--nombre', 'Ana', '--rol', 'admin'], 'opción desconocida: --rol'],
    [['crear', 'ana', '--nombre'], 'revisá el valor de --nombre'],
    [['borrar', 'ana'], 'acción desconocida: borrar'],
    [['baja'], 'falta el usuario'],
    [['baja', 'ana', '--admin'], 'son solo para crear'],
    [['listar', 'ana'], 'listar no lleva usuario'],
    [['clave', 'ana', 'otra'], 'sobra: otra'],
  ])('%j da un error de uso: %s', (args, mensaje) => {
    expect(() => parseComando(args)).toThrow(ErrorDeUso)
    expect(() => parseComando(args)).toThrow(mensaje)
  })
})

describe('ejecutar', () => {
  // En los tests no hay teclado: la contraseña es siempre esta
  const clave = () => Promise.resolve('clave-de-prueba')
  const crearAna: Comando = { accion: 'crear', username: 'ana', nombre: 'Ana', apellido: 'Pérez', rol: 'admin' }

  beforeEach(async () => {
    await pool.query('TRUNCATE usuarios RESTART IDENTITY CASCADE')
  })

  const hashDe = async (username: string) => {
    const { rows } = await pool.query('SELECT password_hash FROM usuarios WHERE username = $1', [username])
    return rows[0].password_hash as string
  }

  test('crear guarda el usuario con la contraseña convertida en hash', async () => {
    expect(await ejecutar(crearAna, clave)).toBe('Usuario ana creado, con rol admin.')
    expect(await verifyPassword('clave-de-prueba', await hashDe('ana'))).toBe(true)
  })

  test('crear un usuario que ya existe falla sin pedir la contraseña', async () => {
    await ejecutar(crearAna, clave)
    const pedirClave = vi.fn(clave)

    await expect(ejecutar(crearAna, pedirClave)).rejects.toThrow('el usuario ana ya existe')
    expect(pedirClave).not.toHaveBeenCalled()
  })

  test('clave cambia la contraseña', async () => {
    await ejecutar(crearAna, clave)

    const otra = () => Promise.resolve('otra-clave-1')
    expect(await ejecutar({ accion: 'clave', username: 'ana' }, otra)).toBe('Contraseña de ana cambiada.')
    expect(await verifyPassword('otra-clave-1', await hashDe('ana'))).toBe(true)
    expect(await verifyPassword('clave-de-prueba', await hashDe('ana'))).toBe(false)
  })

  test('con un usuario que no existe, clave, baja y alta fallan', async () => {
    for (const accion of ['clave', 'baja', 'alta'] as const) {
      await expect(ejecutar({ accion, username: 'nadie' }, clave)).rejects.toThrow('no existe el usuario nadie')
    }
  })

  test('baja y alta, y avisan si ya estaba así', async () => {
    await ejecutar(crearAna, clave)

    expect(await ejecutar({ accion: 'baja', username: 'ana' })).toBe('ana dado de baja: ya no puede entrar.')
    expect(await ejecutar({ accion: 'baja', username: 'ana' })).toMatch(/^ana ya estaba dado de baja desde \d{4}-\d{2}-\d{2}\.$/)
    expect(await ejecutar({ accion: 'alta', username: 'ana' })).toBe('ana dado de alta: puede volver a entrar.')
    expect(await ejecutar({ accion: 'alta', username: 'ana' })).toBe('ana ya estaba activo.')
  })

  test('cambiar la clave y dar de baja cierran las sesiones abiertas', async () => {
    await ejecutar(crearAna, clave)
    const ana = await usuarios.getByUsername('ana')
    const id = ana?.id ?? 0
    const contarSesiones = async () => {
      const { rows } = await pool.query('SELECT COUNT(*)::int AS cantidad FROM sesiones WHERE usuario_id = $1', [id])
      return rows[0].cantidad as number
    }

    await sesiones.crear(id)
    await sesiones.crear(id)
    expect(await ejecutar({ accion: 'clave', username: 'ana' }, clave)).toBe(
      'Contraseña de ana cambiada. Se cerraron sus 2 sesiones abiertas.',
    )
    expect(await contarSesiones()).toBe(0)

    await sesiones.crear(id)
    expect(await ejecutar({ accion: 'baja', username: 'ana' })).toBe(
      'ana dado de baja: ya no puede entrar. Se cerró su sesión abierta.',
    )
    expect(await contarSesiones()).toBe(0)
  })

  test('listar muestra cada usuario con su estado', async () => {
    expect(await ejecutar({ accion: 'listar' })).toMatch(/^No hay usuarios todavía/)

    await ejecutar(crearAna, clave)
    await ejecutar({ accion: 'crear', username: 'juan', nombre: 'Juan', apellido: '', rol: 'usuario' }, clave)
    await ejecutar({ accion: 'baja', username: 'juan' })

    const lineas = (await ejecutar({ accion: 'listar' })).split('\n')
    expect(lineas[0]).toMatch(/^USUARIO\s+NOMBRE\s+ROL\s+ALTA\s+ESTADO$/)
    expect(lineas[1]).toMatch(/^ana\s+Ana Pérez\s+admin\s+\d{4}-\d{2}-\d{2}\s+activo$/)
    expect(lineas[2]).toMatch(/^juan\s+Juan\s+usuario\s+\d{4}-\d{2}-\d{2}\s+de baja desde \d{4}-\d{2}-\d{2}$/)
  })
})
