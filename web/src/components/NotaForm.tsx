import { useState, type SubmitEvent } from 'react'
import { Button, Card, CardContent, Checkbox, FormControlLabel, Stack, TextField, Typography } from '@mui/material'
import type { NotaInput } from '../services/notas.ts'

interface Props {
  // Devuelve si se creó, para vaciar el formulario solo en ese caso
  onCreate: (nota: NotaInput) => Promise<boolean>
}

const NotaForm = ({ onCreate }: Props) => {
  const [titulo, setTitulo] = useState('')
  const [contenido, setContenido] = useState('')
  const [importante, setImportante] = useState(false)

  const handleSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    const creada = await onCreate({ titulo, contenido, importante })
    if (creada) {
      setTitulo('')
      setContenido('')
      setImportante(false)
    }
  }

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack component="form" spacing={2} onSubmit={handleSubmit}>
          <Typography variant="h6" component="h2">
            Nueva nota
          </Typography>
          <TextField
            label="Título"
            value={titulo}
            onChange={event => setTitulo(event.target.value)}
            required
          />
          <TextField
            label="Contenido"
            value={contenido}
            onChange={event => setContenido(event.target.value)}
            multiline
            minRows={3}
          />
          <FormControlLabel
            label="Importante"
            control={
              <Checkbox checked={importante} onChange={event => setImportante(event.target.checked)} />
            }
          />
          <Button type="submit" variant="contained">
            Agregar
          </Button>
        </Stack>
      </CardContent>
    </Card>
  )
}

export default NotaForm
