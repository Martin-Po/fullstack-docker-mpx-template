// El límite de intentos de login. Después de MAX_FALLIDOS intentos fallidos seguidos
// para un mismo usuario, el login queda bloqueado BLOQUEO_MS, aunque la contraseña
// sea correcta. Así nadie puede probar contraseñas sin freno desde el link público.
// El cambio de contraseña usa la misma cuenta: equivocarse con la actual también suma,
// y un bloqueo frena las dos cosas (ver controllers/login.ts).
//
// - Va por usuario y no por IP: a la app todas las conexiones le llegan desde Nginx,
//   con la misma IP.
// - Cuentan también los usuarios que no existen: si no, el bloqueo delataría cuáles existen.
// - Se guarda en memoria: si la app se reinicia, las cuentas vuelven a cero.

export const MAX_FALLIDOS = 5
export const BLOQUEO_MS = 15 * 60 * 1000
// Para que miles de nombres inventados no llenen la memoria
const MAX_REGISTROS = 10000

interface Registro {
  fallidos: number
  ultimoFallo: number
  bloqueadoHasta: number
}

const registros = new Map<string, Registro>()

// Un registro deja de importar cuando no está bloqueado y su último fallo es viejo
const vigente = (registro: Registro, ahora: number) =>
  registro.bloqueadoHasta > ahora || ahora - registro.ultimoFallo < BLOQUEO_MS

const limpiar = (ahora: number) => {
  for (const [username, registro] of registros) {
    if (!vigente(registro, ahora)) {
      registros.delete(username)
    }
  }
  // Si aun así sobran, se van los más viejos (un Map recorre en orden de llegada)
  for (const username of registros.keys()) {
    if (registros.size < MAX_REGISTROS) {
      break
    }
    registros.delete(username)
  }
}

// Los milisegundos que faltan para que el usuario pueda volver a intentar, o 0 si puede ya
const espera = (username: string): number => {
  const registro = registros.get(username)
  return registro ? Math.max(0, registro.bloqueadoHasta - Date.now()) : 0
}

// Anota un intento fallido. Al llegar a MAX_FALLIDOS, bloquea.
const fallo = (username: string) => {
  const ahora = Date.now()
  const anterior = registros.get(username)
  // Los fallidos viejos se olvidan: lo que cuenta son los seguidos
  const fallidos = anterior && vigente(anterior, ahora) ? anterior.fallidos + 1 : 1

  // Se vuelve a insertar para que quede último en el orden de llegada
  registros.delete(username)
  if (registros.size >= MAX_REGISTROS) {
    limpiar(ahora)
  }
  registros.set(username, {
    fallidos: fallidos >= MAX_FALLIDOS ? 0 : fallidos,
    ultimoFallo: ahora,
    bloqueadoHasta: fallidos >= MAX_FALLIDOS ? ahora + BLOQUEO_MS : 0,
  })
}

// Un login bueno reinicia la cuenta
const exito = (username: string) => {
  registros.delete(username)
}

// Para los tests
const cantidad = () => registros.size
const reiniciar = () => {
  registros.clear()
}

export default { espera, fallo, exito, cantidad, reiniciar }
