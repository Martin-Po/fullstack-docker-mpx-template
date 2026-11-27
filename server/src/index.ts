import app from './app.ts'
import config from './utils/config.ts'
import logger from './utils/logger.ts'
import { pool, waitForDb } from './utils/db.ts'
import migrate from './utils/migrate.ts'

// Arranque ordenado: la configuración ya se validó al importarla.
// Falta esperar a la base y migrar; recién después se atienden pedidos.
const start = async () => {
  await waitForDb()
  await migrate()

  const server = app.listen(config.PORT, (error) => {
    if (error) {
      logger.error(`No se pudo abrir el puerto ${config.PORT}: ${error.message}`)
      process.exit(1)
    }
    logger.info(`${config.APP_NAME} corriendo en el puerto ${config.PORT}, bajo ${config.BASE_PATH}/`)
    logger.info(`Entorno: ${config.NODE_ENV}`)
  })

  // Apagado limpio. Docker manda SIGTERM al parar o actualizar el contenedor;
  // Ctrl+C manda SIGINT. Deja de aceptar pedidos, termina los que están en
  // curso, cierra la base y sale.
  let closing = false
  const shutdown = (signal: string) => {
    if (closing) {
      return
    }
    closing = true
    logger.info(`Recibí ${signal}: cerrando...`)

    // Si en 10 segundos no terminó, sale igual
    setTimeout(() => {
      logger.error('El cierre tardó más de 10 segundos: salgo igual')
      process.exit(1)
    }, 10000).unref()

    server.close(() => {
      pool
        .end()
        .then(() => {
          logger.info('Cerrado')
          process.exit(0)
        })
        .catch((error: unknown) => {
          logger.error('Error al cerrar la base', { error: error instanceof Error ? error.message : String(error) })
          process.exit(1)
        })
    })
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'))
  process.on('SIGINT', () => shutdown('SIGINT'))
}

start().catch((error: unknown) => {
  logger.error('La app no pudo arrancar', { error: error instanceof Error ? error.message : String(error) })
  process.exit(1)
})
