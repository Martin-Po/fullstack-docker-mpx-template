# Imagen de la app: un solo contenedor con la API y el front compilado.
# La arma la Pi (o el VPS) desde el repo, cada vez que cambia la rama deploy.
# Para probarla en la PC: npm run prod

# Las dos primeras etapas corren en la arquitectura de la máquina que arma la imagen,
# aunque la imagen sea para otra. Lo que producen es solo JavaScript y sirve igual
# en la Pi, y así no hace falta emular ARM64, que es mucho más lento.

# --- Etapa 1: las dependencias que usa el server en producción ---
FROM --platform=$BUILDPLATFORM node:26-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY web/package.json web/
RUN npm ci --omit=dev --workspace server --no-fund --no-audit

# --- Etapa 2: compilar el server y el front ---
FROM --platform=$BUILDPLATFORM node:26-alpine AS build
WORKDIR /app
# Primero solo los package.json: si no cambiaron, Docker reusa las dependencias ya instaladas
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY web/package.json web/
RUN npm ci --no-fund --no-audit
COPY . .
RUN npm run build --workspace server && npm run build --workspace web

# --- Etapa 3: la imagen final, solo con lo necesario para correr ---
FROM node:26-alpine
WORKDIR /app
ENV NODE_ENV=production

COPY --from=deps /app/node_modules node_modules
COPY app.env ./
COPY server/package.json server/
COPY server/migrations server/migrations
COPY --from=build /app/server/dist server/dist
COPY --from=build /app/web/dist web/dist

# Sin privilegios de root: si alguien tomara la app, no podría tocar el resto del contenedor
USER node

EXPOSE 3000

# Docker consulta el health cada 30 segundos y marca el contenedor como "unhealthy"
# si falla 3 veces seguidas. La ruta sale de app.env, como en el resto de la app.
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD . /app/app.env && wget -q -T 3 -O /dev/null "http://127.0.0.1:${PORT:-3000}/$APP_NAME/api/health" || exit 1

# node directo, sin npm de por medio: así recibe el SIGTERM de Docker y cierra limpio
CMD ["node", "server/dist/index.js"]
