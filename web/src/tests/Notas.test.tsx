import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test, vi } from 'vitest'
import Notas from '../components/Notas.tsx'
import { AlertProvider } from '../context/AlertContext.tsx'
import notasService, { type Nota } from '../services/notas.ts'

// El service se reemplaza por funciones de prueba: los tests no llaman a la API
vi.mock('../services/notas.ts')
vi.mock('../utils/logger.ts')

const nota: Nota = {
  id: 1,
  titulo: 'Comprar pan',
  contenido: 'Integral',
  importante: false,
  fecha_alta: '2026-11-26T12:00:00.000Z',
  fecha_modificacion: null,
}

const renderNotas = () =>
  render(
    <AlertProvider>
      <Notas />
    </AlertProvider>,
  )

describe('Notas', () => {
  test('muestra las notas que devuelve el service', async () => {
    vi.mocked(notasService.getAll).mockResolvedValue([nota])

    renderNotas()

    expect(await screen.findByText('Comprar pan')).toBeInTheDocument()
    expect(screen.getByText('Integral')).toBeInTheDocument()
  })

  test('avisa cuando no hay notas', async () => {
    vi.mocked(notasService.getAll).mockResolvedValue([])

    renderNotas()

    expect(await screen.findByText(/todavía no hay notas/i)).toBeInTheDocument()
  })

  test('si no se pudieron cargar, lo dice en vez de "Todavía no hay notas"', async () => {
    vi.mocked(notasService.getAll).mockRejectedValue(new Error('Network Error'))

    renderNotas()

    expect(await screen.findByText(/no se pudieron cargar las notas/i)).toBeInTheDocument()
    expect(screen.queryByText(/todavía no hay notas/i)).not.toBeInTheDocument()
  })

  test('al enviar el formulario, crea la nota con lo que se cargó y lo vacía', async () => {
    const user = userEvent.setup()
    vi.mocked(notasService.getAll).mockResolvedValue([])
    vi.mocked(notasService.create).mockResolvedValue({ ...nota, importante: true })

    renderNotas()

    await user.type(screen.getByLabelText(/título/i), 'Comprar pan')
    await user.type(screen.getByLabelText(/contenido/i), 'Integral')
    await user.click(screen.getByLabelText(/importante/i))
    await user.click(screen.getByRole('button', { name: /agregar/i }))

    expect(notasService.create).toHaveBeenCalledWith({
      titulo: 'Comprar pan',
      contenido: 'Integral',
      importante: true,
    })
    expect(await screen.findByText('Comprar pan')).toBeInTheDocument()
    expect(screen.getByLabelText(/título/i)).toHaveValue('')
  })

  test('si la API rechaza la nota, deja el formulario como estaba', async () => {
    const user = userEvent.setup()
    vi.mocked(notasService.getAll).mockResolvedValue([])
    vi.mocked(notasService.create).mockRejectedValue(new Error('validation failed'))

    renderNotas()

    await user.type(screen.getByLabelText(/título/i), '   ')
    await user.click(screen.getByRole('button', { name: /agregar/i }))

    expect(notasService.create).toHaveBeenCalled()
    expect(screen.getByLabelText(/título/i)).toHaveValue('   ')
  })

  test('borra la nota después de confirmar', async () => {
    const user = userEvent.setup()
    vi.mocked(notasService.getAll).mockResolvedValue([nota])
    vi.mocked(notasService.remove).mockResolvedValue()
    vi.spyOn(window, 'confirm').mockReturnValue(true)

    renderNotas()

    await user.click(await screen.findByRole('button', { name: /borrar/i }))

    expect(window.confirm).toHaveBeenCalledWith('¿Borrar "Comprar pan"?')
    expect(notasService.remove).toHaveBeenCalledWith(1)
    expect(screen.queryByText('Comprar pan')).not.toBeInTheDocument()
  })
})
