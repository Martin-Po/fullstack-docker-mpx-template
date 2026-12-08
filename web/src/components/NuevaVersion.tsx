import { useEffect, useRef, useState } from 'react'
import axios, { type AxiosResponse } from 'axios'
import { Alert, Button, Snackbar } from '@mui/material'
import versionService from '../services/version.ts'

// Después de un deploy, una pestaña que quedó abierta (sobre todo en el celular) sigue
// con el JavaScript viejo hasta que se recarga. El server manda en cada respuesta de la
// API la versión del front que sirve, en el header X-Version (ver server/src/app.ts).
// Si llega una distinta de la primera que se vio, hay una versión nueva: se avisa, sin
// cortar lo que se está haciendo, con un botón para recargar.
// En desarrollo el server no manda versión, así que nunca avisa.

// La versión que trae una respuesta, o undefined si no trae
const versionDe = (response: AxiosResponse | undefined) => {
  const version: unknown = response?.headers['x-version']
  return typeof version === 'string' ? version : undefined
}

const NuevaVersion = () => {
  const [hayNueva, setHayNueva] = useState(false)
  // La primera que se vio: la de la página que está abierta
  const primera = useRef<string | undefined>(undefined)

  useEffect(() => {
    const anotar = (response: AxiosResponse | undefined) => {
      const version = versionDe(response)
      if (!version) {
        return
      }
      if (primera.current === undefined) {
        primera.current = version
      } else if (version !== primera.current) {
        setHayNueva(true)
      }
    }

    // Mira todas las respuestas de la API, también las de error
    const id = axios.interceptors.response.use(
      response => {
        anotar(response)
        return response
      },
      (error: unknown) => {
        if (axios.isAxiosError(error)) {
          anotar(error.response)
        }
        throw error
      },
    )

    // Un celular que vuelve de estar bloqueado no hace pedidos hasta que se toca algo:
    // al volver a la pestaña se pregunta una vez. Solo si ya se vio una versión.
    // Si falla (por ejemplo, sin conexión), no pasa nada: se pregunta la próxima vez.
    const alVolver = () => {
      if (document.visibilityState === 'visible' && primera.current !== undefined) {
        versionService.consultar().catch(() => undefined)
      }
    }
    document.addEventListener('visibilitychange', alVolver)

    return () => {
      axios.interceptors.response.eject(id)
      document.removeEventListener('visibilitychange', alVolver)
    }
  }, [])

  // Queda abierto hasta que se recarga, abajo al centro como los avisos. No bloquea nada:
  // se puede terminar lo que se estaba haciendo y recargar después.
  return (
    <Snackbar open={hayNueva} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
      <Alert
        severity="info"
        variant="filled"
        action={
          <Button color="inherit" size="small" onClick={() => versionService.recargar()}>
            Recargar
          </Button>
        }
        sx={{ width: '100%', alignItems: 'center' }}
      >
        Hay una versión nueva de la app.
      </Alert>
    </Snackbar>
  )
}

export default NuevaVersion
