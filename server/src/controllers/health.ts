import { Router } from 'express'

const healthRouter = Router()

// Para saber si la app está viva. En el paso siguiente también chequea la base.
healthRouter.get('/', (_request, response) => {
  response.json({ status: 'ok' })
})

export default healthRouter
