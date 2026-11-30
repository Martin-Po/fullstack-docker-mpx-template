import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest'
import intentos, { MAX_FALLIDOS, BLOQUEO_MS } from '../src/utils/intentos.ts'

// El reloj es de mentira: se adelanta a mano para no esperar 15 minutos
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-11-30T12:00:00Z'))
  intentos.reiniciar()
})

afterEach(() => {
  vi.useRealTimers()
})

const fallar = (username: string, veces: number) => {
  for (let i = 0; i < veces; i++) {
    intentos.fallo(username)
  }
}

const adelantar = (ms: number) => {
  vi.setSystemTime(Date.now() + ms)
}

describe('intentos', () => {
  test('bloquea después de 5 fallidos seguidos y desbloquea a los 15 minutos', () => {
    fallar('ana', MAX_FALLIDOS - 1)
    expect(intentos.espera('ana')).toBe(0)

    intentos.fallo('ana')
    expect(intentos.espera('ana')).toBe(BLOQUEO_MS)

    adelantar(BLOQUEO_MS - 1000)
    expect(intentos.espera('ana')).toBe(1000)

    adelantar(1000)
    expect(intentos.espera('ana')).toBe(0)
  })

  test('después del bloqueo, la cuenta arranca de cero', () => {
    fallar('ana', MAX_FALLIDOS)
    adelantar(BLOQUEO_MS)

    fallar('ana', MAX_FALLIDOS - 1)
    expect(intentos.espera('ana')).toBe(0)
  })

  test('un login bueno reinicia la cuenta', () => {
    fallar('ana', MAX_FALLIDOS - 1)
    intentos.exito('ana')
    fallar('ana', MAX_FALLIDOS - 1)
    expect(intentos.espera('ana')).toBe(0)
  })

  test('los fallidos viejos se olvidan: cuentan los seguidos', () => {
    fallar('ana', MAX_FALLIDOS - 1)
    adelantar(BLOQUEO_MS + 1000)
    intentos.fallo('ana')
    expect(intentos.espera('ana')).toBe(0)
  })

  test('cada usuario cuenta por separado', () => {
    fallar('ana', MAX_FALLIDOS)
    expect(intentos.espera('ana')).toBeGreaterThan(0)
    expect(intentos.espera('juan')).toBe(0)
  })

  test('miles de nombres inventados no llenan la memoria', () => {
    for (let i = 0; i < 10500; i++) {
      intentos.fallo(`inventado-${i}`)
    }
    expect(intentos.cantidad()).toBeLessThanOrEqual(10000)
    // Los más nuevos siguen contando
    expect(intentos.cantidad()).toBeGreaterThan(0)
  })

  test('los registros viejos se limpian antes de borrar los nuevos', () => {
    fallar('ana', MAX_FALLIDOS)
    for (let i = 0; i < 9999; i++) {
      intentos.fallo(`viejo-${i}`)
    }
    // Pasa el bloqueo de ana: todos esos registros quedan viejos
    adelantar(BLOQUEO_MS)
    fallar('juan', MAX_FALLIDOS)

    expect(intentos.espera('juan')).toBe(BLOQUEO_MS)
    expect(intentos.cantidad()).toBe(1)
  })
})
