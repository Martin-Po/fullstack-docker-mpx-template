import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import axios from 'axios'
import type { AlertColor } from '@mui/material'
import { logger } from '../utils/logger.ts'
import { esSesionVencida, SESION_VENCIDA } from '../utils/sesionVencida.ts'

// Avisos flotantes para toda la app. Desde cualquier componente:
//   const { showAlert } = useAlert()
//   showAlert({ message: 'Nota creada', severity: 'success' })
//   showAlert({ error })   // muestra el mensaje que mandó la API
// El aviso lo dibuja AlertBox, que está en App.tsx.

interface Alert {
  id: number
  message: string
  severity: AlertColor
  duration: number
}

interface ShowAlertOptions {
  message?: string
  severity?: AlertColor
  duration?: number // En milisegundos
  error?: unknown
}

interface AlertContextValue {
  alert: Alert | null
  showAlert: (options: ShowAlertOptions) => void
  hideAlert: () => void
}

// Lo que responde el server cuando algo falla (ver errorHandler en server/src/utils/middleware.ts)
interface ApiError {
  error?: string
  details?: { field: string; message: string }[]
}

// Saca el texto para mostrar de un error de la API o de cualquier otro error
const errorMessage = (error: unknown): string => {
  if (axios.isAxiosError<ApiError>(error)) {
    const data = error.response?.data
    if (data?.details) {
      return data.details.map(detail => `${detail.field}: ${detail.message}`).join('. ')
    }
    return data?.error ?? error.message
  }
  if (error instanceof Error) {
    return error.message
  }
  return 'Ocurrió un error inesperado'
}

const AlertContext = createContext<AlertContextValue | null>(null)

export const AlertProvider = ({ children }: { children: ReactNode }) => {
  const [alert, setAlert] = useState<Alert | null>(null)

  // useCallback: las funciones son siempre las mismas, así se pueden usar en un useEffect
  const showAlert = useCallback(({ message, severity, duration = 4000, error }: ShowAlertOptions) => {
    if (error) {
      logger.error(error)
    }
    // Quien hizo el pedido también avisa, después de SesionContext: sin esto, su aviso
    // («login required») taparía al de la sesión vencida
    if (esSesionVencida(error)) {
      setAlert({ id: Date.now(), message: SESION_VENCIDA, severity: 'warning', duration })
      return
    }
    setAlert({
      id: Date.now(),
      message: error ? errorMessage(error) : (message ?? ''),
      severity: severity ?? (error ? 'error' : 'info'),
      duration,
    })
  }, [])

  const hideAlert = useCallback(() => setAlert(null), [])

  return (
    <AlertContext.Provider value={{ alert, showAlert, hideAlert }}>
      {children}
    </AlertContext.Provider>
  )
}

// El hook va junto al provider para tener todo el aviso en un archivo. ESLint lo marca
// porque, si cambia este archivo, Vite recarga la página entera en vez de solo el componente.
// eslint-disable-next-line react-refresh/only-export-components
export const useAlert = () => {
  const context = useContext(AlertContext)
  if (!context) {
    throw new Error('useAlert tiene que usarse dentro de <AlertProvider>')
  }
  return context
}
