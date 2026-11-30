import crypto from 'node:crypto'
import { describe, test, expect } from 'vitest'
import { hashPassword, verifyPassword, passwordSchema } from '../src/utils/password.ts'

describe('hashPassword y verifyPassword', () => {
  test('la contraseña correcta pasa y otra no', async () => {
    const hash = await hashPassword('caballo-bateria-123')

    expect(await verifyPassword('caballo-bateria-123', hash)).toBe(true)
    expect(await verifyPassword('caballo-bateria-124', hash)).toBe(false)
  })

  test('no guarda la contraseña, y la misma da hashes distintos por la sal', async () => {
    const primero = await hashPassword('misma-clave-1')
    const segundo = await hashPassword('misma-clave-1')

    expect(primero).not.toBe(segundo)
    expect(primero).not.toContain('misma-clave-1')
  })

  test('el hash guarda el método y los parámetros', async () => {
    const hash = await hashPassword('una-clave-1')
    expect(hash).toMatch(/^scrypt\$32768\$8\$3\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/)
  })

  test('verifica un hash hecho con otros parámetros, como uno viejo', async () => {
    const salt = crypto.randomBytes(16)
    const hash = crypto.scryptSync('clave-vieja-1', salt, 64, { N: 1024, r: 8, p: 1 })
    const guardado = `scrypt$1024$8$1$${salt.toString('base64')}$${hash.toString('base64')}`

    expect(await verifyPassword('clave-vieja-1', guardado)).toBe(true)
    expect(await verifyPassword('otra-clave-1', guardado)).toBe(false)
  })

  test('un hash con otro formato no verifica, sin tirar error', async () => {
    const rotos = [
      '',
      'texto-plano',
      'bcrypt$10$abc',
      'scrypt$x$8$1$c2Fs$aGFzaA==',
      // N tiene que ser potencia de 2: scrypt lo rechaza
      'scrypt$1000$8$1$c2Fs$aGFzaA==',
      'scrypt$1024$8$1$c2Fs$aGFzaA==$sobra',
    ]
    for (const roto of rotos) {
      expect(await verifyPassword('lo-que-sea', roto)).toBe(false)
    }
  })
})

describe('passwordSchema', () => {
  test('pide al menos 8 caracteres', () => {
    expect(passwordSchema.safeParse('corta').success).toBe(false)
    expect(passwordSchema.safeParse('12345678').success).toBe(true)
  })
})
