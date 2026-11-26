import { createTheme } from '@mui/material/styles'

// Tema de la app: colores, fuente y forma de los componentes de MUI.
// Para darle estilo propio a una app nueva, se cambia este archivo y nada más.
//
// Regla para los componentes: los colores salen siempre del tema
// (color="primary", bgcolor: 'background.paper', color: 'text.secondary'),
// nunca un hex suelto. Así el modo oscuro anda solo, sin tocar cada componente.
const theme = createTheme({
  // Usa variables CSS: cambiar de modo no vuelve a dibujar toda la app.
  // 'class' marca el modo con la clase light o dark en <html>; index.html usa la misma.
  cssVariables: { colorSchemeSelector: 'class' },

  // Una paleta para cada modo. De cada color alcanza con el `main`: MUI calcula
  // light y dark (para el hover y los estados) y contrastText (el texto encima).
  // Además de primary y secondary, MUI trae error, warning, info y success,
  // que también se pueden cambiar acá, dentro de cada palette.
  colorSchemes: {
    light: {
      palette: {
        primary: { main: '#2563eb' },
        secondary: { main: '#7c3aed' },
      },
    },
    dark: {
      palette: {
        primary: { main: '#60a5fa' },
        secondary: { main: '#a78bfa' },
      },
    },
  },

  // La fuente se carga en main.tsx (@fontsource-variable/inter); si se cambia acá, cambiar también ese import
  typography: {
    fontFamily: '"Inter Variable", system-ui, sans-serif',
  },

  shape: {
    borderRadius: 8,
  },

  // Ajustes para todos los componentes de un tipo
  components: {
    MuiButton: {
      styleOverrides: {
        root: { textTransform: 'none' }, // Sin MAYÚSCULAS forzadas
      },
    },
  },
})

export default theme
