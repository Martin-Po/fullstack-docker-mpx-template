// El comando para administrar los usuarios del login desde la terminal.
// No hay registro abierto: las cuentas se crean acá.
//
//   En la PC:  npm run usuarios -- crear ana --nombre Ana --admin
//   En la Pi:  ~/infra/bin/usuarios-app <nombre> listar
//              (atajo de: docker exec -it app-<nombre> node server/dist/usuarios-cli.js listar)
//   En un VPS: docker compose exec app node server/dist/usuarios-cli.js listar
//
// Va en src/ (y no en scripts/, como el seed) para que quede en la imagen de producción.
import { parseArgs } from 'node:util'
import { z } from 'zod'
import { pool } from './utils/db.ts'
import { passwordSchema, hashPassword } from './utils/password.ts'
import usuarios from './models/usuarios.ts'
import type { Rol, Usuario } from './models/usuarios.ts'
import sesiones from './models/sesiones.ts'

const AYUDA = `Uso: usuarios <acción> [usuario] [opciones]

  crear <usuario> --nombre <nombre> [--apellido <apellido>] [--admin]
  listar
  clave <usuario>      cambia la contraseña
  baja <usuario>       ya no puede entrar
  alta <usuario>       vuelve a poder entrar

La contraseña se pide por teclado, sin mostrarla.

Ejemplos:
  En la PC:  npm run usuarios -- crear ana --nombre Ana --admin
  En la Pi:  ~/infra/bin/usuarios-app <nombre> listar`

export type Comando =
  | { accion: 'ayuda' }
  | { accion: 'listar' }
  | { accion: 'crear'; username: string; nombre: string; apellido: string; rol: Rol }
  | { accion: 'clave' | 'baja' | 'alta'; username: string }

// Un error en cómo se escribió el comando: además del mensaje, se muestra la ayuda
export class ErrorDeUso extends Error {}

const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9._-]{3,50}$/, 'el usuario lleva de 3 a 50 caracteres: letras sin acento, números, punto, guion o guion bajo')
const nombreSchema = z
  .string()
  .trim()
  .min(1, 'falta el nombre: --nombre <nombre>')
  .max(100, 'el nombre puede tener hasta 100 caracteres')
const apellidoSchema = z.string().trim().max(100, 'el apellido puede tener hasta 100 caracteres')

const validar = <T>(schema: z.ZodType<T>, value: unknown): T => {
  const result = schema.safeParse(value)
  if (!result.success) {
    throw new ErrorDeUso(result.error.issues[0]?.message ?? 'dato inválido')
  }
  return result.data
}

const requerirUsuario = (accion: string, username: string | undefined): string => {
  if (!username) {
    throw new ErrorDeUso(`falta el usuario: ${accion} <usuario>`)
  }
  return username
}

// Convierte lo que se escribió en la terminal en un comando. No toca la base.
export const parseComando = (args: string[]): Comando => {
  let parsed
  try {
    parsed = parseArgs({
      args,
      allowPositionals: true,
      options: {
        nombre: { type: 'string' },
        apellido: { type: 'string' },
        admin: { type: 'boolean' },
        help: { type: 'boolean', short: 'h' },
      },
    })
  } catch (error) {
    // parseArgs avisa en inglés: se traduce a algo corto, con la opción que falló
    const message = error instanceof Error ? error.message : String(error)
    const opcion = /'(-[^' ]+)/.exec(message)?.[1] ?? ''
    const code = error instanceof Error && 'code' in error ? error.code : undefined
    throw new ErrorDeUso(
      code === 'ERR_PARSE_ARGS_UNKNOWN_OPTION' ? `opción desconocida: ${opcion}` : `revisá el valor de ${opcion}`,
      { cause: error },
    )
  }

  const { values, positionals } = parsed
  const [accion, username, ...sobrantes] = positionals

  if (values.help) {
    return { accion: 'ayuda' }
  }
  if (sobrantes.length > 0) {
    throw new ErrorDeUso(`sobra: ${sobrantes.join(' ')}`)
  }
  const tieneOpciones = values.nombre !== undefined || values.apellido !== undefined || values.admin !== undefined
  if (accion !== 'crear' && tieneOpciones) {
    throw new ErrorDeUso('--nombre, --apellido y --admin son solo para crear')
  }

  switch (accion) {
    case undefined:
    case 'ayuda':
      return { accion: 'ayuda' }
    case 'listar':
      if (username !== undefined) {
        throw new ErrorDeUso('listar no lleva usuario')
      }
      return { accion: 'listar' }
    case 'crear':
      return {
        accion: 'crear',
        username: validar(usernameSchema, requerirUsuario(accion, username)),
        nombre: validar(nombreSchema, values.nombre ?? ''),
        apellido: validar(apellidoSchema, values.apellido ?? ''),
        rol: values.admin ? 'admin' : 'usuario',
      }
    case 'clave':
    case 'baja':
    case 'alta':
      return { accion, username: validar(usernameSchema, requerirUsuario(accion, username)) }
    default:
      throw new ErrorDeUso(`acción desconocida: ${accion}`)
  }
}

// Pide un dato por teclado sin mostrar lo que se escribe
const preguntarOculto = (pregunta: string) =>
  new Promise<string>((resolve, reject) => {
    const { stdin, stdout } = process
    if (!stdin.isTTY) {
      reject(new Error('la contraseña se pide por teclado: corré el comando en una terminal (desde la PC a la Pi, con ssh -t)'))
      return
    }

    stdout.write(pregunta)
    stdin.setRawMode(true)
    stdin.setEncoding('utf8')
    stdin.resume()

    let valor = ''
    const terminar = () => {
      stdin.off('data', onData)
      stdin.setRawMode(false)
      stdin.pause()
      stdout.write('\n')
    }
    // En modo "raw" llega tecla por tecla y no se muestra nada en pantalla
    const onData = (chunk: string) => {
      for (const char of chunk) {
        if (char === '\r' || char === '\n') {
          terminar()
          resolve(valor)
          return
        }
        if (char === '\u0003') {
          // Ctrl+C
          terminar()
          reject(new Error('cancelado'))
          return
        }
        if (char === '\u007f' || char === '\b') {
          // Borrar la última letra
          valor = Array.from(valor).slice(0, -1).join('')
        } else if (char === '\u001b') {
          // Flechas y otras teclas especiales: se ignoran
          return
        } else if (char >= ' ') {
          valor += char
        }
      }
    }
    stdin.on('data', onData)
  })

const pedirClaveNueva = async (): Promise<string> => {
  const clave = await preguntarOculto('Contraseña: ')
  const valida = passwordSchema.safeParse(clave)
  if (!valida.success) {
    throw new Error(valida.error.issues[0]?.message ?? 'contraseña inválida')
  }
  const repetida = await preguntarOculto('Repetila: ')
  if (clave !== repetida) {
    throw new Error('las contraseñas no coinciden: no se cambió nada')
  }
  return clave
}

const fecha = (date: Date) => date.toISOString().slice(0, 10)

// Alinea las columnas para la terminal
const formatearTabla = (filas: string[][]) => {
  const anchos = (filas[0] ?? []).map((_, i) => Math.max(...filas.map((fila) => (fila[i] ?? '').length)))
  return filas.map((fila) => fila.map((celda, i) => celda.padEnd(anchos[i] ?? 0)).join('  ').trimEnd()).join('\n')
}

const sesionesCerradas = (cantidad: number) => {
  if (cantidad === 0) {
    return ''
  }
  return cantidad === 1 ? ' Se cerró su sesión abierta.' : ` Se cerraron sus ${cantidad} sesiones abiertas.`
}

const buscar = async (username: string): Promise<Usuario> => {
  const usuario = await usuarios.getByUsername(username)
  if (!usuario) {
    throw new Error(`no existe el usuario ${username}`)
  }
  return usuario
}

// Hace lo que pide el comando y devuelve el texto para mostrar.
// En los tests no hay teclado: ahí pedirClave se reemplaza por una función que devuelve una fija.
export const ejecutar = async (comando: Comando, pedirClave = pedirClaveNueva): Promise<string> => {
  switch (comando.accion) {
    case 'ayuda':
      return AYUDA

    case 'listar': {
      const lista = await usuarios.getAll()
      if (lista.length === 0) {
        return 'No hay usuarios todavía. Para crear uno: crear <usuario> --nombre <nombre>'
      }
      return formatearTabla([
        ['USUARIO', 'NOMBRE', 'ROL', 'ALTA', 'ESTADO'],
        ...lista.map((usuario) => [
          usuario.username,
          `${usuario.nombre} ${usuario.apellido}`.trim(),
          usuario.rol,
          fecha(usuario.fecha_alta),
          usuario.fecha_baja ? `de baja desde ${fecha(usuario.fecha_baja)}` : 'activo',
        ]),
      ])
    }

    case 'crear': {
      // Se revisa antes de pedir la contraseña, para no pedirla de gusto
      if (await usuarios.getByUsername(comando.username)) {
        throw new Error(`el usuario ${comando.username} ya existe`)
      }
      const clave = await pedirClave()
      const usuario = await usuarios.create({
        username: comando.username,
        nombre: comando.nombre,
        apellido: comando.apellido,
        rol: comando.rol,
        passwordHash: await hashPassword(clave),
      })
      return `Usuario ${usuario.username} creado${usuario.rol === 'admin' ? ', con rol admin' : ''}.`
    }

    case 'clave': {
      const usuario = await buscar(comando.username)
      const clave = await pedirClave()
      await usuarios.setPassword(usuario.username, await hashPassword(clave))
      // Por si la anterior se filtró: hay que volver a entrar con la nueva en todos lados
      const cerradas = await sesiones.borrarDeUsuario(usuario.id)
      return `Contraseña de ${usuario.username} cambiada.${sesionesCerradas(cerradas)}`
    }

    case 'baja': {
      const usuario = await buscar(comando.username)
      if (usuario.fecha_baja) {
        return `${usuario.username} ya estaba dado de baja desde ${fecha(usuario.fecha_baja)}.`
      }
      await usuarios.darDeBaja(usuario.username)
      const cerradas = await sesiones.borrarDeUsuario(usuario.id)
      return `${usuario.username} dado de baja: ya no puede entrar.${sesionesCerradas(cerradas)}`
    }

    case 'alta': {
      const usuario = await buscar(comando.username)
      if (!usuario.fecha_baja) {
        return `${usuario.username} ya estaba activo.`
      }
      await usuarios.darDeAlta(usuario.username)
      return `${usuario.username} dado de alta: puede volver a entrar.`
    }
  }
}

const main = async () => {
  let comando: Comando
  try {
    comando = parseComando(process.argv.slice(2))
  } catch (error) {
    if (error instanceof ErrorDeUso) {
      console.error(`Error: ${error.message}\n\n${AYUDA}`)
      process.exitCode = 1
      return
    }
    throw error
  }

  try {
    if (comando.accion !== 'ayuda') {
      // La tabla la crean las migraciones cuando arranca la app
      const result = await pool.query<{ tabla: string | null }>("SELECT to_regclass('usuarios') AS tabla")
      if (!result.rows[0]?.tabla) {
        throw new Error('la tabla usuarios todavía no existe: arrancá la app una vez para que aplique las migraciones')
      }
    }
    console.log(await ejecutar(comando))
  } catch (error) {
    console.error(`Error: ${error instanceof Error ? error.message : String(error)}`)
    process.exitCode = 1
  } finally {
    await pool.end()
  }
}

// Solo corre al ejecutar este archivo. Al importarlo (en los tests) no hace nada.
if (import.meta.main) {
  await main()
}
