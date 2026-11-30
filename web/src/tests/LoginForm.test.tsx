import { render, screen } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import LoginForm from '../components/LoginForm.tsx'
import { AlertProvider } from '../context/AlertContext.tsx'
import { SesionProvider } from '../context/SesionContext.tsx'
import sesionService from '../services/sesion.ts'
import { errorHttp } from './errorHttp.ts'

// El service se reemplaza por funciones de prueba: los tests no llaman a la API
vi.mock('../services/sesion.ts')
vi.mock('../utils/logger.ts')

beforeEach(() => {
  vi.mocked(sesionService.getEstado).mockResolvedValue({ login: true, usuario: null })
})

const renderLogin = () =>
  render(
    <AlertProvider>
      <SesionProvider>
        <LoginForm />
      </SesionProvider>
    </AlertProvider>,
  )

const completar = async (user: UserEvent, username: string, password: string) => {
  await user.type(screen.getByLabelText(/usuario/i), username)
  await user.type(screen.getByLabelText(/contraseña/i), password)
  await user.click(screen.getByRole('button', { name: 'Entrar' }))
}

describe('LoginForm', () => {
  test('manda el usuario y la contraseña que se cargaron', async () => {
    const user = userEvent.setup()
    vi.mocked(sesionService.login).mockResolvedValue({ username: 'ana', nombre: 'Ana', apellido: '', rol: 'admin' })

    renderLogin()
    await completar(user, 'ana', 'clave-123')

    expect(sesionService.login).toHaveBeenCalledWith('ana', 'clave-123')
  })

  test('con usuario o contraseña incorrectos lo dice y vacía la contraseña', async () => {
    const user = userEvent.setup()
    vi.mocked(sesionService.login).mockRejectedValue(errorHttp(401, { error: 'invalid username or password' }))

    renderLogin()
    await completar(user, 'ana', 'mala-123')

    expect(await screen.findByText('Usuario o contraseña incorrectos.')).toBeInTheDocument()
    expect(screen.getByLabelText(/contraseña/i)).toHaveValue('')
    expect(screen.getByLabelText(/usuario/i)).toHaveValue('ana')
  })

  test('con demasiados intentos dice cuántos minutos esperar', async () => {
    const user = userEvent.setup()
    vi.mocked(sesionService.login).mockRejectedValue(errorHttp(429, { error: 'too many attempts', retryAfter: 840 }))

    renderLogin()
    await completar(user, 'ana', 'mala-123')

    expect(await screen.findByText('Demasiados intentos fallidos. Probá de nuevo en 14 minutos.')).toBeInTheDocument()
  })
})
