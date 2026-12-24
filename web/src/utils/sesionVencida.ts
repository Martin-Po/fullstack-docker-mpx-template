import axios from 'axios'

// Un 401 de la API quiere decir que la sesión ya no vale. El del login no cuenta:
// es una contraseña mala, y lo muestra el formulario.
export const esSesionVencida = (error: unknown) =>
  axios.isAxiosError(error) && error.response?.status === 401 && !error.config?.url?.endsWith('/login')

export const SESION_VENCIDA = 'Tu sesión venció: volvé a entrar'
