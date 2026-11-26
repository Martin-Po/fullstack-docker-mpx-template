import app from './app.ts'
import config from './utils/config.ts'
import logger from './utils/logger.ts'

app.listen(config.PORT, () => {
  logger.info(`${config.APP_NAME} corriendo en el puerto ${config.PORT}, bajo ${config.BASE_PATH}/`)
  logger.info(`Entorno: ${config.NODE_ENV}`)
})
