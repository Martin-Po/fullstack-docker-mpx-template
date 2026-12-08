import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { MemoryRouter } from 'react-router'
import { ThemeProvider } from '@mui/material/styles'
import App from '../App.tsx'
import theme from '../theme.ts'
import { AlertProvider } from '../context/AlertContext.tsx'
import { SesionProvider } from '../context/SesionContext.tsx'
import sesionService, { type Usuario } from '../services/sesion.ts'
import usuariosService, { type UsuarioDeLista } from '../services/usuarios.ts'
import notasService from '../services/notas.ts'

// Los services se reemplazan por funciones de prueba: los tests no llaman a la API
vi.mock('../services/sesion.ts')
vi.mock('../services/usuarios.ts')
vi.mock('../services/notas.ts')
vi.mock('../utils/logger.ts')

const ana: Usuario = { username: 'ana', nombre: 'Ana', apellido: '', rol: 'admin' }
const beto: Usuario = { username: 'beto', nombre: 'Beto', apellido: 'Gómez', rol: 'usuario' }

const lista: UsuarioDeLista[] = [
  { ...ana, id: 1, fecha_alta: '2026-12-07T12:00:00Z', fecha_baja: null },
  { ...beto, id: 2, fecha_alta: '2026-12-07T12:00:00Z', fecha_baja: null },
]

// La pantalla se prueba dentro de la app entera, para ver también quién llega a ella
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
  // Por defecto entró ana, que es admin
  vi.mocked(sesionService.getEstado).mockResolvedValue({ login: true, usuario: ana })
  vi.mocked(usuariosService.getAll).mockResolvedValue(lista)
  vi.mocked(notasService.getAll).mockResolvedValue([])
})

// La fila de la tabla con ese usuario
const fila = async (username: string) => {
  const tabla = await screen.findByRole('table', { name: 'Usuarios' })
  return within(tabla).getByText(username).closest('tr')!
}

describe('la pantalla de usuarios', () => {
  test('el admin llega desde el menú de la cuenta y ve la lista', async () => {
    const user = userEvent.setup()
    renderApp('/')

    await user.click(await screen.findByRole('button', { name: 'Cuenta' }))
    await user.click(screen.getByRole('menuitem', { name: 'Usuarios' }))

    expect(await screen.findByRole('heading', { name: 'Usuarios' })).toBeInTheDocument()
    expect(within(await fila('beto')).getByText('Beto Gómez')).toBeInTheDocument()
  })

  test('el admin crea un usuario con la contraseña que le va a pasar, que se ve al escribirla', async () => {
    const user = userEvent.setup()
    vi.mocked(usuariosService.crear).mockResolvedValue({ ...lista[1]!, id: 3, username: 'caro', nombre: 'Caro', apellido: '' })
    renderApp('/usuarios')

    await user.click(await screen.findByRole('button', { name: 'Crear usuario' }))
    const dialogo = screen.getByRole('dialog')
    await user.type(within(dialogo).getByLabelText(/Usuario/), 'caro')
    await user.type(within(dialogo).getByLabelText(/Nombre/), 'Caro')
    await user.type(within(dialogo).getByLabelText(/^Contraseña/), 'corta')
    expect(within(dialogo).getByLabelText(/^Contraseña/)).toHaveAttribute('type', 'text')
    expect(within(dialogo).getByRole('button', { name: 'Crear' })).toBeDisabled()

    await user.type(within(dialogo).getByLabelText(/^Contraseña/), '-pero-larga')
    await user.click(within(dialogo).getByRole('button', { name: 'Crear' }))

    expect(usuariosService.crear).toHaveBeenCalledWith({
      username: 'caro',
      nombre: 'Caro',
      apellido: '',
      rol: 'usuario',
      password: 'corta-pero-larga',
    })
    expect(await screen.findByText('Usuario caro creado')).toBeInTheDocument()
    // Vuelve a pedir la lista, para mostrar el nuevo
    expect(usuariosService.getAll).toHaveBeenCalledTimes(2)
  })

  test('a los demás les pone una contraseña nueva; a sí mismo, no', async () => {
    const user = userEvent.setup()
    vi.mocked(usuariosService.cambiarClave).mockResolvedValue()
    renderApp('/usuarios')

    expect(within(await fila('ana')).queryByRole('button')).not.toBeInTheDocument()

    await user.click(within(await fila('beto')).getByRole('button', { name: 'Contraseña nueva' }))
    await user.type(screen.getByRole('textbox', { name: /Contraseña nueva/ }), 'otra-clave-larga')
    await user.click(screen.getByRole('button', { name: 'Cambiar' }))

    expect(usuariosService.cambiarClave).toHaveBeenCalledWith('beto', 'otra-clave-larga')
    expect(await screen.findByText('Contraseña de beto cambiada')).toBeInTheDocument()
  })

  test('dar de baja pide confirmación; si no se confirma, no hace nada', async () => {
    const user = userEvent.setup()
    vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    vi.mocked(usuariosService.cambiarBaja).mockResolvedValue({ ...lista[1]!, fecha_baja: '2026-12-07T13:00:00Z' })
    renderApp('/usuarios')

    await user.click(within(await fila('beto')).getByRole('button', { name: 'Dar de baja' }))
    expect(usuariosService.cambiarBaja).not.toHaveBeenCalled()

    await user.click(within(await fila('beto')).getByRole('button', { name: 'Dar de baja' }))
    expect(window.confirm).toHaveBeenCalledTimes(2)
    expect(usuariosService.cambiarBaja).toHaveBeenCalledWith('beto', true)
  })

  test('dar de alta no pide confirmación', async () => {
    const user = userEvent.setup()
    vi.spyOn(window, 'confirm')
    vi.mocked(usuariosService.getAll).mockResolvedValue([lista[0]!, { ...lista[1]!, fecha_baja: '2026-12-07T13:00:00Z' }])
    vi.mocked(usuariosService.cambiarBaja).mockResolvedValue(lista[1]!)
    renderApp('/usuarios')

    expect(within(await fila('beto')).getByText('de baja')).toBeInTheDocument()
    await user.click(within(await fila('beto')).getByRole('button', { name: 'Dar de alta' }))

    expect(window.confirm).not.toHaveBeenCalled()
    expect(usuariosService.cambiarBaja).toHaveBeenCalledWith('beto', false)
  })

  test('un usuario que no es admin no tiene la pantalla ni la opción en el menú', async () => {
    const user = userEvent.setup()
    vi.mocked(sesionService.getEstado).mockResolvedValue({ login: true, usuario: beto })
    renderApp('/usuarios')

    expect(await screen.findByText(/Página no encontrada/)).toBeInTheDocument()
    expect(usuariosService.getAll).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Cuenta' }))
    expect(screen.queryByRole('menuitem', { name: 'Usuarios' })).not.toBeInTheDocument()
  })
})
