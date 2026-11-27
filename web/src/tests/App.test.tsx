import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test } from 'vitest'
import { MemoryRouter } from 'react-router'
import { ThemeProvider } from '@mui/material/styles'
import App from '../App.tsx'
import theme from '../theme.ts'
import { AlertProvider } from '../context/AlertContext.tsx'

// Prueba lo que trae el template, sin depender de ninguna página de la app:
// sigue sirviendo después de sacar el ejemplo notas.
const renderApp = (path: string) =>
  render(
    <ThemeProvider theme={theme}>
      <AlertProvider>
        <MemoryRouter initialEntries={[path]}>
          <App />
        </MemoryRouter>
      </AlertProvider>
    </ThemeProvider>,
  )

beforeEach(() => {
  localStorage.clear()
})

describe('App', () => {
  test('una ruta que no existe muestra "Página no encontrada" con un link al inicio', () => {
    renderApp('/no-existe')

    expect(screen.getByText(/Página no encontrada/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Volver al inicio' })).toHaveAttribute('href', '/')
  })

  test('el botón de la barra cambia el modo de color y lo recuerda', async () => {
    const user = userEvent.setup()
    renderApp('/no-existe')

    await user.click(screen.getByRole('button', { name: 'Modo de color' }))
    expect(screen.getAllByRole('menuitem').map(item => item.textContent)).toEqual(['Claro', 'Oscuro', 'Sistema'])

    await user.click(screen.getByRole('menuitem', { name: 'Oscuro' }))

    expect(document.documentElement).toHaveClass('dark')
    expect(localStorage.getItem('mui-mode')).toBe('dark')
  })
})
