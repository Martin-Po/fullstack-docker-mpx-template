import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, test, expect, beforeEach, afterAll } from 'vitest'
import migrate from '../src/utils/migrate.ts'
import { pool } from '../src/utils/db.ts'

// Cada test arma su propia carpeta de migraciones de prueba
let dir: string

const writeMigration = (name: string, sql: string) => {
  fs.writeFileSync(path.join(dir, name), sql)
}

const cleanUp = async () => {
  await pool.query('DROP TABLE IF EXISTS prueba_migrate')
  await pool.query("DELETE FROM schema_migrations WHERE name LIKE '9%_prueba_%'")
}

beforeEach(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'migraciones-'))
  await cleanUp()
})

afterAll(async () => {
  await cleanUp()
  await pool.end()
})

describe('migrate', () => {
  test('aplica las migraciones en orden y las anota', async () => {
    // Se escriben al revés para comprobar que se ordenan por nombre
    writeMigration('902_prueba_insertar.sql', "INSERT INTO prueba_migrate (texto) VALUES ('hola');")
    writeMigration('901_prueba_crear.sql', 'CREATE TABLE prueba_migrate (texto TEXT NOT NULL);')

    await migrate(dir)

    const rows = await pool.query('SELECT texto FROM prueba_migrate')
    expect(rows.rows).toEqual([{ texto: 'hola' }])

    const applied = await pool.query("SELECT name FROM schema_migrations WHERE name LIKE '9%_prueba_%' ORDER BY name")
    expect(applied.rows.map((row) => row.name)).toEqual(['901_prueba_crear.sql', '902_prueba_insertar.sql'])
  })

  test('no repite una migración ya aplicada', async () => {
    writeMigration('901_prueba_crear.sql', 'CREATE TABLE prueba_migrate (texto TEXT NOT NULL);')
    writeMigration('902_prueba_insertar.sql', "INSERT INTO prueba_migrate (texto) VALUES ('hola');")

    await migrate(dir)
    await migrate(dir)

    const rows = await pool.query('SELECT texto FROM prueba_migrate')
    expect(rows.rows).toHaveLength(1)
  })

  test('si una migración falla, no queda nada a medias', async () => {
    writeMigration(
      '901_prueba_rota.sql',
      'CREATE TABLE prueba_migrate (texto TEXT NOT NULL); INSERT INTO tabla_que_no_existe VALUES (1);',
    )

    await expect(migrate(dir)).rejects.toThrow('Falló la migración 901_prueba_rota.sql')

    // La tabla del principio del archivo tampoco quedó creada
    const table = await pool.query("SELECT to_regclass('prueba_migrate') AS existe")
    expect(table.rows[0].existe).toBeNull()

    const applied = await pool.query("SELECT name FROM schema_migrations WHERE name = '901_prueba_rota.sql'")
    expect(applied.rowCount).toBe(0)
  })
})
