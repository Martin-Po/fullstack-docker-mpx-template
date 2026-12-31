import axios from 'axios'

// Opcional: si delante de la app hay otra puerta (un proxy con su propia entrada), puede dejar
// de pasar con la página abierta. Contesta 401 con { puerta: true }, y no es la sesión de la app:
// se recarga la página, y la puerta muestra su entrada.
export const esDeLaPuerta = (error: unknown) =>
  axios.isAxiosError<{ puerta?: boolean } | undefined>(error) &&
  error.response?.status === 401 &&
  error.response.data?.puerta === true

// Cualquier otro 401 de la API quiere decir que la sesión ya no vale. El del login no cuenta:
// es una contraseña mala, y lo muestra el formulario.
export const esSesionVencida = (error: unknown) =>
  axios.isAxiosError(error) &&
  error.response?.status === 401 &&
  !esDeLaPuerta(error) &&
  !error.config?.url?.endsWith('/login')

export const SESION_VENCIDA = 'Tu sesión venció: volvé a entrar'
