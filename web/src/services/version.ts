import axios from 'axios'

// Lo que usa el aviso de versión nueva (ver components/NuevaVersion.tsx)

// Un pedido liviano, solo para que el server mande su versión: el health, que anda
// también sin sesión. La versión la lee el interceptor del aviso, como en cualquier pedido.
const consultar = async () => {
  await axios.get(`${import.meta.env.BASE_URL}api/health`)
}

// Vuelve a cargar la página, con el JavaScript nuevo. Va acá y no en el componente
// para que los tests la puedan reemplazar: en jsdom, location.reload no se puede.
const recargar = () => {
  window.location.reload()
}

export default { consultar, recargar }
