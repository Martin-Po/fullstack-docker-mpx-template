import { useEffect, useState } from 'react'
import {
  Card,
  CardActions,
  CardContent,
  CircularProgress,
  Grid,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material'
import DeleteIcon from '@mui/icons-material/Delete'
import StarIcon from '@mui/icons-material/Star'
import StarBorderIcon from '@mui/icons-material/StarBorder'
import notasService, { type Nota, type NotaInput } from '../services/notas.ts'
import { useAlert } from '../context/AlertContext.tsx'
import NotaForm from './NotaForm.tsx'

// Página de ejemplo del template: lista de notas con alta, importante y borrado.
// En una app nueva, se borra junto con NotaForm, services/notas.ts y su test.

const formatFecha = (fecha: string) =>
  new Date(fecha).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' })

const Notas = () => {
  const [notas, setNotas] = useState<Nota[]>([])
  const [cargando, setCargando] = useState(true)
  const [fallo, setFallo] = useState(false)
  const { showAlert } = useAlert()

  useEffect(() => {
    notasService
      .getAll()
      .then(setNotas)
      .catch(error => {
        setFallo(true)
        showAlert({ error })
      })
      .finally(() => setCargando(false))
  }, [showAlert])

  const crearNota = async (nota: NotaInput) => {
    try {
      const creada = await notasService.create(nota)
      setNotas([creada, ...notas])
      showAlert({ message: 'Nota creada', severity: 'success' })
      return true
    } catch (error) {
      showAlert({ error })
      return false
    }
  }

  const cambiarImportante = async (nota: Nota) => {
    try {
      const actualizada = await notasService.update(nota.id, {
        titulo: nota.titulo,
        contenido: nota.contenido,
        importante: !nota.importante,
      })
      setNotas(notas.map(n => (n.id === nota.id ? actualizada : n)))
    } catch (error) {
      showAlert({ error })
    }
  }

  const borrarNota = async (nota: Nota) => {
    if (!window.confirm(`¿Borrar "${nota.titulo}"?`)) {
      return
    }
    try {
      await notasService.remove(nota.id)
      setNotas(notas.filter(n => n.id !== nota.id))
      showAlert({ message: 'Nota borrada', severity: 'success' })
    } catch (error) {
      showAlert({ error })
    }
  }

  return (
    <Stack spacing={3}>
      <Typography variant="h4" component="h1">
        Notas
      </Typography>

      {/* En pantallas chicas va todo en una columna; desde md, el formulario a la izquierda */}
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 4 }}>
          <NotaForm onCreate={crearNota} />
        </Grid>

        <Grid size={{ xs: 12, md: 8 }}>
          {cargando ? (
            <CircularProgress aria-label="Cargando notas" />
          ) : notas.length === 0 ? (
            <Typography color="text.secondary">
              {fallo ? 'No se pudieron cargar las notas. Recargá la página para probar de nuevo.' : 'Todavía no hay notas.'}
            </Typography>
          ) : (
            <Stack spacing={2}>
              {notas.map(nota => (
                <Card key={nota.id} variant="outlined">
                  <CardContent>
                    <Typography variant="h6" component="h2">
                      {nota.titulo}
                    </Typography>
                    {nota.contenido && (
                      <Typography sx={{ whiteSpace: 'pre-wrap', mt: 1 }}>{nota.contenido}</Typography>
                    )}
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                      {formatFecha(nota.fecha_alta)}
                    </Typography>
                  </CardContent>
                  <CardActions>
                    <Tooltip title={nota.importante ? 'Quitar de importantes' : 'Marcar como importante'}>
                      <IconButton onClick={() => cambiarImportante(nota)}>
                        {nota.importante ? <StarIcon color="warning" /> : <StarBorderIcon />}
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Borrar">
                      <IconButton onClick={() => borrarNota(nota)}>
                        <DeleteIcon />
                      </IconButton>
                    </Tooltip>
                  </CardActions>
                </Card>
              ))}
            </Stack>
          )}
        </Grid>
      </Grid>
    </Stack>
  )
}

export default Notas
