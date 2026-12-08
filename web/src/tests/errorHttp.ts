import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'

// Un error de axios como el que da una respuesta del server con ese status
export const errorHttp = (status: number, data: unknown = {}, url = '/demo/api/login', headers = {}) => {
  const config = { url, headers: {} } as InternalAxiosRequestConfig
  const response = { status, data, statusText: '', headers, config } as AxiosResponse
  return new AxiosError(`Request failed with status code ${status}`, 'ERR_BAD_REQUEST', config, null, response)
}
