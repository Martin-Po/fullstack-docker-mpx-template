import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { MemoryRouter } from 'react-router'
import { ThemeProvider } from '@mui/material/styles'
import axios from 'axios'
import App from '../App.tsx'
import theme from '../theme.ts'
import { AlertProvider } from '../context/AlertContext.tsx'
import { SesionProvider } from '../context/SesionContext.tsx'
import sesionService, { type Usuario } from '../services/sesion.ts'
import notasService from '../services/notas.ts'
import versionService from '../services/version.ts'
import { errorHttp } from './errorHttp.ts'

// Los services se reemplazan por funciones de prueba: los tests no llaman a la API
vi.mock('../services/sesion.ts')
vi.mock('../services/notas.ts')
vi.mock('../utils/logger.ts')

const ana: Usuario = { username: 'ana', nombre: 'Ana', apellido: 'Pérez', rol: 'admin' }

// Prueba lo que trae el template: la barra, el login y la página que no existe.
// Sigue sirviendo después de sacar el ejemplo notas.
const renderApp = (path: string) =>
  render(
    <ThemeProvider theme={theme}>
      <AlertProvider>
        <SesionProvider>
          <MemoryRouter initialEntries={[path]}>
            <App />
          </MemoryRouter>
        </SesionProvider>
      </AlertProvider>
    </ThemeProvider>,
  )

beforeEach(() => {
  localStorage.clear()
  // Por defecto, una app sin login (LOGIN=no)
  vi.mocked(sesionService.getEstado).mockResolvedValue({ login: false, usuario: null })
  vi.mocked(notasService.getAll).mockResolvedValue([])
})

describe('App', () => {
  test('una ruta que no existe muestra "Página no encontrada" con un link al inicio', async () => {
    renderApp('/no-existe')

    expect(await screen.findByText(/Página no encontrada/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Volver al inicio' })).toHaveAttribute('href', '/')
  })

  test('el nombre de la app en la barra lleva al inicio', async () => {
    const user = userEvent.setup()
    renderApp('/no-existe')
    await screen.findByText(/Página no encontrada/)

    // El único link de la barra (header) es el nombre, se llame como se llame la app
    const nombre = within(screen.getByRole('banner')).getByRole('link')
    expect(nombre).toHaveAttribute('href', '/')

    await user.click(nombre)
    expect(screen.queryByText(/Página no encontrada/)).not.toBeInTheDocument()
  })

  test('el botón de la barra cambia el modo de color y lo recuerda', async () => {
    const user = userEvent.setup()
    renderApp('/no-existe')
    await screen.findByText(/Página no encontrada/)

    await user.click(screen.getByRole('button', { name: 'Modo de color' }))
    expect(screen.getAllByRole('menuitem').map(item => item.textContent)).toEqual(['Claro', 'Oscuro', 'Sistema'])

    await user.click(screen.getByRole('menuitem', { name: 'Oscuro' }))

    expect(document.documentElement).toHaveClass('dark')
    expect(localStorage.getItem('mui-mode')).toBe('dark')
  })
})

describe('login', () => {
  test('sin login no pide usuario ni muestra la cuenta', async () => {
    renderApp('/no-existe')

    await screen.findByText(/Página no encontrada/)
    expect(screen.queryByRole('heading', { name: 'Entrar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cuenta' })).not.toBeInTheDocument()
  })

  test('con login y sin sesión, el formulario reemplaza a las páginas', async () => {
    vi.mocked(sesionService.getEstado).mockResolvedValue({ login: true, usuario: null })
    renderApp('/')

    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Notas' })).not.toBeInTheDocument()
    expect(notasService.getAll).not.toHaveBeenCalled()
  })

  test('al entrar, muestra la página y el nombre en la barra', async () => {
    const user = userEvent.setup()
    vi.mocked(sesionService.getEstado).mockResolvedValue({ login: true, usuario: null })
    vi.mocked(sesionService.login).mockResolvedValue(ana)
    renderApp('/')

    await user.type(await screen.findByLabelText(/usuario/i), 'ana')
    await user.type(screen.getByLabelText(/contraseña/i), 'clave-123')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByRole('heading', { name: 'Notas' })).toBeInTheDocument()
    expect(screen.getByText('Ana')).toBeInTheDocument()
  })

  test('Salir avisa al server y vuelve al login', async () => {
    const user = userEvent.setup()
    vi.mocked(sesionService.getEstado).mockResolvedValue({ login: true, usuario: ana })
    vi.mocked(sesionService.logout).mockResolvedValue()
    renderApp('/no-existe')

    await user.click(await screen.findByRole('button', { name: 'Cuenta' }))
    await user.click(screen.getByRole('menuitem', { name: 'Salir' }))

    expect(sesionService.logout).toHaveBeenCalled()
    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument()
  })

  // Abre el diálogo desde el menú de la cuenta y carga las tres contraseñas
  const cargarCambioDeClave = async (user: ReturnType<typeof userEvent.setup>, repetida: string) => {
    await user.click(await screen.findByRole('button', { name: 'Cuenta' }))
    await user.click(screen.getByRole('menuitem', { name: 'Cambiar contraseña' }))
    await user.type(screen.getByLabelText(/Contraseña actual/), '12345678')
    await user.type(screen.getByLabelText(/Contraseña nueva/), 'una-clave-nueva')
    await user.type(screen.getByLabelText(/Repetí la nueva/), repetida)
  }

  test('desde la cuenta se cambia la contraseña: pide la actual y la nueva dos veces', async () => {
    const user = userEvent.setup()
    vi.mocked(sesionService.getEstado).mockResolvedValue({ login: true, usuario: ana })
    vi.mocked(sesionService.cambiarClave).mockResolvedValue()
    renderApp('/no-existe')

    await cargarCambioDeClave(user, 'una-clave-distinta')
    expect(screen.getByRole('button', { name: 'Cambiar' })).toBeDisabled()

    await user.clear(screen.getByLabelText(/Repetí la nueva/))
    await user.type(screen.getByLabelText(/Repetí la nueva/), 'una-clave-nueva')
    await user.click(screen.getByRole('button', { name: 'Cambiar' }))

    expect(sesionService.cambiarClave).toHaveBeenCalledWith('12345678', 'una-clave-nueva')
    expect(await screen.findByText('Contraseña cambiada')).toBeInTheDocument()
  })

  test('si hubo demasiados intentos, el cambio de contraseña avisa cuánto esperar', async () => {
    const user = userEvent.setup()
    vi.mocked(sesionService.getEstado).mockResolvedValue({ login: true, usuario: ana })
    vi.mocked(sesionService.cambiarClave).mockRejectedValue(
      errorHttp(429, { error: 'too many attempts', retryAfter: 900 }, '/demo/api/clave'),
    )
    renderApp('/no-existe')

    await cargarCambioDeClave(user, 'una-clave-nueva')
    await user.click(screen.getByRole('button', { name: 'Cambiar' }))

    expect(await screen.findByText('Demasiados intentos fallidos. Probá de nuevo en 15 minutos.')).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  test('si la sesión vence, el próximo pedido a la API vuelve al login con un aviso', async () => {
    vi.mocked(sesionService.getEstado).mockResolvedValue({ login: true, usuario: ana })
    renderApp('/no-existe')
    await screen.findByRole('button', { name: 'Cuenta' })

    // Un pedido cualquiera que el server rechaza porque la sesión ya no vale
    await act(async () => {
      await axios
        .get('/demo/api/notas', { adapter: config => Promise.reject(errorHttp(401, { error: 'login required' }, config.url)) })
        .catch(() => undefined)
    })

    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument()
    expect(screen.getByText('Tu sesión venció: volvé a entrar')).toBeInTheDocument()
  })

  test('si lo frena una puerta de afuera de la app, recarga la página y no pide la contraseña', async () => {
    const recargar = vi.spyOn(versionService, 'recargar').mockImplementation(() => undefined)
    vi.mocked(sesionService.getEstado).mockResolvedValue({ login: true, usuario: ana })
    renderApp('/no-existe')
    await screen.findByRole('button', { name: 'Cuenta' })

    await act(async () => {
      await axios
        .get('/demo/api/notas', {
          adapter: config =>
            Promise.reject(errorHttp(401, { error: 'hay que volver a entrar', puerta: true }, config.url)),
        })
        .catch(() => undefined)
    })

    expect(recargar).toHaveBeenCalledOnce()
    expect(screen.queryByRole('heading', { name: 'Entrar' })).not.toBeInTheDocument()
    recargar.mockRestore()
  })
})
