import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import axios from 'axios'
import sesionService, { type Usuario } from '../services/sesion.ts'
import versionService from '../services/version.ts'
import { esDeLaPuerta, esSesionVencida, SESION_VENCIDA } from '../utils/sesionVencida.ts'
import { useAlert } from './AlertContext.tsx'

// La sesión del login para toda la app. Desde cualquier componente:
//   const { usuario, salir } = useSesion()
// Si la app no usa login (LOGIN=no en app.env), loginActivo es false y usuario, null.

interface SesionContextValue {
  // true hasta que el server contesta, al abrir la app
  cargando: boolean
  loginActivo: boolean
  usuario: Usuario | null
  // Si el server rechaza el login, tira el error de axios: lo muestra LoginForm
  entrar: (username: string, password: string) => Promise<void>
  salir: () => Promise<void>
}

const SesionContext = createContext<SesionContextValue | null>(null)

export const SesionProvider = ({ children }: { children: ReactNode }) => {
  const [cargando, setCargando] = useState(true)
  const [loginActivo, setLoginActivo] = useState(false)
  const [usuario, setUsuario] = useState<Usuario | null>(null)
  const { showAlert } = useAlert()

  // El interceptor de abajo necesita saber si había alguien adentro, sin registrarse de nuevo cada vez.
  // Por eso el usuario se cambia siempre con cambiarUsuario, que lo anota también acá en el momento.
  // Con un useEffect se anotaría después de dibujar, y un 401 que llegara justo antes no lo vería.
  const usuarioRef = useRef<Usuario | null>(null)
  const cambiarUsuario = useCallback((nuevo: Usuario | null) => {
    usuarioRef.current = nuevo
    setUsuario(nuevo)
  }, [])

  // Al abrir la app: ¿usa login? ¿quién entró?
  useEffect(() => {
    sesionService
      .getEstado()
      .then(estado => {
        setLoginActivo(estado.login)
        cambiarUsuario(estado.usuario)
      })
      .catch(error => showAlert({ error }))
      .finally(() => setCargando(false))
  }, [showAlert, cambiarUsuario])

  // Si la sesión vence mientras se usa la app, el próximo pedido a la API vuelve con 401:
  // se vuelve al login. El 401 del login mismo (contraseña mala) lo maneja el formulario.
  useEffect(() => {
    const id = axios.interceptors.response.use(undefined, (error: unknown) => {
      if (esDeLaPuerta(error)) {
        versionService.recargar()
      }
      if (esSesionVencida(error)) {
        if (usuarioRef.current) {
          showAlert({ message: SESION_VENCIDA, severity: 'warning' })
        }
        cambiarUsuario(null)
      }
      // El error sigue su camino: quien hizo el pedido también se entera
      throw error
    })
    return () => axios.interceptors.response.eject(id)
  }, [showAlert, cambiarUsuario])

  const entrar = useCallback(async (username: string, password: string) => {
    cambiarUsuario(await sesionService.login(username, password))
  }, [cambiarUsuario])

  // Avisa al server, que cierra la sesión de este dispositivo. Si falla, sigue adentro y lo avisa.
  const salir = useCallback(async () => {
    try {
      await sesionService.logout()
      cambiarUsuario(null)
    } catch (error) {
      showAlert({ error })
    }
  }, [showAlert, cambiarUsuario])

  return (
    <SesionContext.Provider value={{ cargando, loginActivo, usuario, entrar, salir }}>
      {children}
    </SesionContext.Provider>
  )
}

// El hook va junto al provider, como useAlert: ESLint lo marca por la recarga de Vite
// eslint-disable-next-line react-refresh/only-export-components
export const useSesion = () => {
  const context = useContext(SesionContext)
  if (!context) {
    throw new Error('useSesion tiene que usarse dentro de <SesionProvider>')
  }
  return context
}
