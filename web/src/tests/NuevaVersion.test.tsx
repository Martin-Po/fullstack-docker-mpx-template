import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import axios from 'axios'
import NuevaVersion from '../components/NuevaVersion.tsx'
import versionService from '../services/version.ts'
import { errorHttp } from './errorHttp.ts'

// El service se reemplaza por funciones de prueba: los tests no llaman a la API ni recargan
vi.mock('../services/version.ts')

const AVISO = 'Hay una versión nueva de la app.'

beforeEach(() => {
  vi.mocked(versionService.consultar).mockResolvedValue()
})

// Un pedido cualquiera a la API, que el server contesta con esa versión (sin versión, como en desarrollo)
const pedido = (version?: string) =>
  act(async () => {
    await axios.get('/demo/api/notas', {
      adapter: config =>
        Promise.resolve({ data: [], status: 200, statusText: 'OK', headers: version ? { 'x-version': version } : {}, config }),
    })
  })

// Lo mismo, pero el server responde con un error
const pedidoConError = (status: number, version: string) =>
  act(async () => {
    await axios
      .get('/demo/api/notas', {
        adapter: config => Promise.reject(errorHttp(status, { error: 'login required' }, config.url, { 'x-version': version })),
      })
      .catch(() => undefined)
  })

// Como si se volviera a la pestaña (o se desbloqueara el celular)
const volver = () => fireEvent(document, new Event('visibilitychange'))

describe('NuevaVersion', () => {
  test('mientras el server manda la misma versión, no avisa', async () => {
    render(<NuevaVersion />)

    await pedido('aaa111')
    await pedido('aaa111')

    expect(screen.queryByText(AVISO)).not.toBeInTheDocument()
  })

  test('si llega otra versión, avisa con un botón que recarga la página', async () => {
    const user = userEvent.setup()
    render(<NuevaVersion />)

    await pedido('aaa111')
    await pedido('bbb222')

    expect(await screen.findByText(AVISO)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Recargar' }))
    expect(versionService.recargar).toHaveBeenCalled()
  })

  test('también se entera por una respuesta de error', async () => {
    render(<NuevaVersion />)

    await pedido('aaa111')
    await pedidoConError(401, 'bbb222')

    expect(await screen.findByText(AVISO)).toBeInTheDocument()
  })

  test('al volver a la pestaña pregunta la versión, solo si ya vio una', async () => {
    const visibilidad = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
    render(<NuevaVersion />)

    // Sin versión (en desarrollo) no hay nada que comparar: ni pregunta ni avisa
    await pedido()
    volver()
    expect(versionService.consultar).not.toHaveBeenCalled()

    await pedido('aaa111')
    volver()
    expect(versionService.consultar).toHaveBeenCalledTimes(1)

    // Al irse de la pestaña no pregunta
    visibilidad.mockReturnValue('hidden')
    volver()
    expect(versionService.consultar).toHaveBeenCalledTimes(1)
    expect(screen.queryByText(AVISO)).not.toBeInTheDocument()

    visibilidad.mockRestore()
  })
})
