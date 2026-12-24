import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axios from 'axios'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, test, vi } from 'vitest'
import App from '../App.tsx'
import { AlertProvider } from '../context/AlertContext.tsx'
import { SesionProvider } from '../context/SesionContext.tsx'
import { casos } from '../muestra/casos.ts'
import Muestra from '../muestra/Muestra.tsx'
import { usarServerFalso } from '../muestra/server.ts'

vi.mock('../utils/logger.ts')

// Que la página de muestra no quede vieja: cada caso muestra lo que dice

const adaptador = axios.defaults.adapter
afterEach(() => {
  axios.defaults.adapter = adaptador
})

const abrir = (clave: string) => {
  usarServerFalso(casos.find(caso => caso.clave === clave)!)
  render(
    <AlertProvider>
      <SesionProvider>
        <MemoryRouter>
          <App />
        </MemoryRouter>
      </SesionProvider>
    </AlertProvider>,
  )
}

describe('los casos de la muestra', () => {
  test.each([
    ['normal', 'Comprar pan'],
    ['vacia', 'Todavía no hay notas.'],
    ['muchas', 'Nota número 40'],
    ['error', 'Something went wrong in the server'],
    ['version', 'Hay una versión nueva de la app.'],
  ])('%s', async (clave, texto) => {
    abrir(clave)
    expect(await screen.findByText(texto)).toBeInTheDocument()
  })

  test('cargando: el pedido no termina', async () => {
    abrir('cargando')
    expect(await screen.findByLabelText('Cargando notas')).toBeInTheDocument()
  })

  test('no-guarda: avisa y no se pierde lo escrito', async () => {
    abrir('no-guarda')
    await userEvent.type(await screen.findByLabelText(/título/i), 'Regar')
    await userEvent.click(screen.getByRole('button', { name: 'Agregar' }))
    expect(await screen.findByText('Something went wrong in the server')).toBeInTheDocument()
    expect(screen.getByLabelText(/título/i)).toHaveValue('Regar')
  })

  test('login: rechaza la contraseña', async () => {
    abrir('login')
    await userEvent.type(await screen.findByLabelText(/usuario/i), 'ana')
    await userEvent.type(screen.getByLabelText(/contraseña/i), 'una-cualquiera')
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(await screen.findByText('Usuario o contraseña incorrectos.')).toBeInTheDocument()
  })

  test('vencida: al marcar una nota, vuelve al login', async () => {
    abrir('vencida')
    await userEvent.click((await screen.findAllByRole('button', { name: 'Marcar como importante' }))[0]!)
    expect(await screen.findByRole('button', { name: 'Entrar' })).toBeInTheDocument()
    expect(screen.getByText('Tu sesión venció: volvé a entrar')).toBeInTheDocument()
    expect(screen.queryByText('login required')).not.toBeInTheDocument()
  })

  test('en el de siempre, agregar y borrar funcionan', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    abrir('normal')
    await userEvent.type(await screen.findByLabelText(/título/i), 'Regar')
    await userEvent.click(screen.getByRole('button', { name: 'Agregar' }))
    expect(await screen.findByText('Regar')).toBeInTheDocument()
    await userEvent.click(screen.getAllByRole('button', { name: 'Borrar' })[0]!)
    expect(await screen.findByText('Nota borrada')).toBeInTheDocument()
    expect(screen.queryByText('Regar')).not.toBeInTheDocument()
  })
})

test('los botones cambian el caso que se ve', async () => {
  render(<Muestra />)
  expect(screen.getByTitle('La app: Con notas')).toHaveAttribute('src', '?caso=normal')
  await userEvent.click(screen.getByRole('button', { name: 'Sin notas' }))
  expect(screen.getByTitle('La app: Sin notas')).toHaveAttribute('src', '?caso=vacia')
})
