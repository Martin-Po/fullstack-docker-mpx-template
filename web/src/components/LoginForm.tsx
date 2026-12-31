import { useState, type SubmitEvent } from 'react'
import axios from 'axios'
import { Alert, Button, Card, CardContent, Stack, TextField, Typography } from '@mui/material'
import { useAlert } from '../context/AlertContext.tsx'
import { useSesion } from '../context/SesionContext.tsx'
import { esDeLaPuerta } from '../utils/sesionVencida.ts'

// Lo que se muestra cuando el server rechaza el login (ver server/src/controllers/login.ts).
// Para cualquier otro error devuelve undefined y se usa el aviso de siempre.
const mensajeDeError = (error: unknown): string | undefined => {
  if (!axios.isAxiosError<{ retryAfter?: number }>(error)) {
    return undefined
  }
  if (error.response?.status === 401 && !esDeLaPuerta(error)) {
    return 'Usuario o contraseña incorrectos.'
  }
  if (error.response?.status === 429) {
    const minutos = Math.max(1, Math.ceil((error.response.data?.retryAfter ?? 900) / 60))
    return `Demasiados intentos fallidos. Probá de nuevo en ${minutos} ${minutos === 1 ? 'minuto' : 'minutos'}.`
  }
  return undefined
}

// La pantalla para entrar. App la muestra en lugar de las páginas cuando hay login y nadie entró.
const LoginForm = () => {
  const { entrar } = useSesion()
  const { showAlert } = useAlert()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [mensajeError, setMensajeError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  const handleSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    setEnviando(true)
    setMensajeError(null)
    try {
      await entrar(username, password)
    } catch (error) {
      const mensaje = mensajeDeError(error)
      if (mensaje) {
        setMensajeError(mensaje)
        setPassword('')
      } else {
        showAlert({ error })
      }
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Card variant="outlined" sx={{ maxWidth: 400, mx: 'auto', mt: { xs: 2, sm: 6 } }}>
      <CardContent>
        <Stack component="form" spacing={2} onSubmit={handleSubmit}>
          <Typography variant="h5" component="h1">
            Entrar
          </Typography>

          {mensajeError && <Alert severity="error">{mensajeError}</Alert>}

          {/* autoComplete: el navegador ofrece guardar la contraseña y la completa la próxima vez */}
          <TextField
            label="Usuario"
            value={username}
            onChange={event => setUsername(event.target.value)}
            required
            autoFocus
            autoComplete="username"
            slotProps={{ htmlInput: { autoCapitalize: 'none', spellCheck: false } }}
          />
          <TextField
            label="Contraseña"
            type="password"
            value={password}
            onChange={event => setPassword(event.target.value)}
            required
            autoComplete="current-password"
          />
          <Button type="submit" variant="contained" disabled={enviando}>
            {enviando ? 'Entrando…' : 'Entrar'}
          </Button>
        </Stack>
      </CardContent>
    </Card>
  )
}

export default LoginForm
