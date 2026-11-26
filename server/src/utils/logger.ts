import winston from 'winston'
import config from './config.ts'

// Todo va a la consola. Docker guarda y rota esos logs, así que no hace falta un archivo.
// En desarrollo, texto con colores; en producción, JSON con la hora.
const format =
  config.NODE_ENV === 'development'
    ? winston.format.combine(winston.format.colorize(), winston.format.simple())
    : winston.format.combine(winston.format.timestamp(), winston.format.json())

const logger = winston.createLogger({
  level: config.LOG_LEVEL,
  format,
  transports: [new winston.transports.Console()],
  // En los tests no ensucia la salida
  silent: config.NODE_ENV === 'test',
})

export default logger
