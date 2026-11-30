# Template fullstack (MPX)

Base para apps rápidas: Express, React y Postgres, en un solo contenedor por app.
Cada app vive bajo su propia ruta (`/demo/`, `/otra-app/`...) y se publica sola al hacer push a `main`.

## Qué trae

- **Server:** Node 26, Express 5 y TypeScript estricto. SQL escrito a mano con `pg`, migraciones en `.sql`, validación con zod y logs con winston.
- **Front:** React 19, Vite 8, MUI 9 con modo claro, oscuro y del sistema, React Router y axios.
- **Tests:** Vitest. Los del server corren contra un Postgres de prueba; los del front, con Testing Library.
- **Calidad:** ESLint, chequeo de tipos y una CI en GitHub Actions.
- **Producción:** cada push a `main` que pasa los tests se publica solo en la Pi, que arma la imagen allá mismo. Si una app crece, `vps/` la lleva a un VPS propio.
- **Ejemplo:** el módulo `notas`, completo de punta a punta, para usar de molde o borrar.

## Qué necesitás en la PC

- **Docker Desktop.**
- **Node, cualquier versión reciente:** solo para escribir `npm run ...`. Las dependencias, los tests y la app corren en un contenedor con Node 26.

## Arrancar

```bash
npm run setup     # la primera vez: genera los secretos locales en secrets/
npm run dev       # levanta la base, el server y el front (Ctrl+C para parar)
```

- **Dirección:** la app queda en http://localhost:5173/demo/.
- **La primera vez** tarda más, porque instala las dependencias.
- **Datos de ejemplo:** `npm run db:seed` carga unas notas.
- **Recarga en caliente:** al guardar un archivo, el front se actualiza al instante y el server se reinicia solo.

## Comandos

Todos corren en Docker.

| Comando | Qué hace |
| --- | --- |
| `npm run setup` | Genera los secretos locales que falten. Con `npm run setup -- --rotar`, les da valores nuevos a todos. |
| `npm run dev` | Levanta todo en desarrollo, con recarga en caliente. |
| `npm run lint` | ESLint en todo el proyecto. Falla también con avisos. |
| `npm run typecheck` | Chequea los tipos del server y del front. |
| `npm test` | Corre los tests del server, contra la base `app_test`, y los del front. |
| `npm run prod` | Arma la imagen de producción y la levanta en http://localhost:3001/demo/. |
| `npm run db:seed` | Carga datos de ejemplo, solo si la tabla está vacía. |
| `npm run db:prune` | Borra todas las tablas y los datos de la base local. Al reiniciar, la app vuelve a migrar. |

## Cómo está organizado

```
app.env               el nombre de la app: el único lugar donde va
compose.yml           solo para la PC: la base, el entorno de desarrollo y la prueba de producción
Dockerfile            la imagen de producción
scripts/setup.mjs     genera los secretos locales
vps/                  para correr la app sola en un VPS, fuera de la Pi

server/
  src/index.ts        arranque: espera la base, migra y recién ahí atiende pedidos
  src/app.ts          Express: rutas, front compilado y manejo de errores
  src/controllers/    las rutas de cada recurso
  src/models/         el SQL de cada recurso
  src/utils/          configuración, base, logger, middleware y migrador
  migrations/         archivos .sql numerados
  scripts/            seed y prune
  tests/

web/
  index.html          el título de la pestaña
  public/             el favicon
  src/main.tsx        tema, avisos y router
  src/App.tsx         las páginas de la app
  src/theme.ts        colores, fuente y modo oscuro
  src/components/     pantallas y piezas de la interfaz
  src/services/       las llamadas a la API, con axios
  src/context/        el aviso global (useAlert)
  src/tests/
```

## Crear una app desde el template

1. **Repo:** generá un repo nuevo desde este en GitHub, con *Use this template*, y clonalo.
2. **Nombre:** cambialo en `app.env`, solo con minúsculas, números y guiones. De ahí salen la ruta de la app (`/<nombre>/`), la de la API (`/<nombre>/api/`) y el nombre de la base en producción.
3. **Nombre visible:** el título de la pestaña va en `web/index.html` y el de la barra, en `web/src/components/structures/HomeStructure.tsx`. El ícono es `web/public/favicon.svg`.
4. **Colores:** van en `web/src/theme.ts`. Alcanza con el `main` de cada color, para el modo claro y para el oscuro. En los componentes, usá siempre los colores del tema (`color="primary"`, `sx={{ color: 'text.secondary' }}`) y nunca un hex: así el modo oscuro anda solo.
5. **El ejemplo `notas`:** sacalo o usalo de base, como se explica abajo.
6. **Probar:** `npm run setup` y `npm run dev`.
7. **Primer push a `main`:** si pasan los tests, la CI crea la rama `deploy`, que es la que publica la Pi.
8. **Publicar en la Pi:** lo hace la plataforma de la Pi, que vive en el repo `infra`:
   - Corré `~/infra/bin/nueva-app <nombre> <usuario/repo>`.
   - La primera vez muestra una *deploy key*: pegala en el repo, en *Settings → Deploy keys*, sin *Allow write access*, y corré el mismo comando otra vez. La clave solo sirve para leer este repo.
   - Crea la base, el secreto, la ruta y el contenedor. La app queda en `/<nombre>/`.

   Desde ahí, cada push a `main` se publica solo.

## Sacar el ejemplo `notas`

En el server:

- **La migración:** `server/migrations/001_notas.sql` se borra antes del primer deploy. Si la app ya se publicó, no la borres: agregá una migración nueva con `DROP TABLE notas;`.
- **El código:** borrá `server/src/models/notas.ts` y `server/src/controllers/notas.ts`, y en `server/src/app.ts` sacá el import de `notasRouter` y su `app.use`.
- **El test:** `server/tests/notas_api.test.ts`.
- **El seed:** en `server/scripts/seed.ts`, cambiá los ejemplos por los de tu app. Si no lo vas a usar, borralo junto con el script `db:seed` de `server/package.json` y del `package.json` de la raíz.

En el front:

- **Los archivos:** `web/src/components/Notas.tsx`, `web/src/components/NotaForm.tsx`, `web/src/services/notas.ts` y `web/src/tests/Notas.test.tsx`.
- **La página principal:** en `web/src/App.tsx`, la ruta `/` muestra `<Notas />`. Cambiala por tu página.

Después, `npm run lint`, `npm run typecheck` y `npm test` muestran si quedó algo colgado.

## Base de datos

- **Cambios en la base:** agregá un archivo en `server/migrations` con el número siguiente, por ejemplo `002_agregar_categoria.sql`. Al arrancar, la app aplica las que falten, cada una entera o nada.
- **Una migración ya aplicada no se edita:** para cambiar algo, se agrega otra.
- **El SQL de cada recurso** va en `server/src/models/`, siempre con parámetros (`$1`, `$2`...) y nunca armando el texto con los datos.
- **Para conectarte con un cliente como DBeaver** mientras corre `npm run dev`: `localhost:5432`, con usuario y base `app`. La contraseña está en `secrets/db_password.txt`.
- **Los tests** usan siempre la base `app_test`, nunca la de desarrollo.

## Secretos

- **Dónde están:** son archivos en `secrets/`, que git ignora, y los genera `npm run setup`. Hoy hay uno solo: `db_password`.
- **Cómo los lee la app:** de `/run/secrets/<nombre>`, donde los monta Docker. Si el archivo no está, los toma de la variable de entorno; así corren los tests en la CI.
- **Para agregar uno:** sumalo a la lista `SECRETS` de `scripts/setup.mjs`, a `secrets:` en `compose.yml` y a `server/src/utils/config.ts`.
- **Nunca van en el código ni en `app.env`.**

## Producción

- **La imagen:** el server sirve la API en `/<nombre>/api/` y el front compilado en `/<nombre>/`. Corre sin root y Docker chequea `/<nombre>/api/health` cada 30 segundos.
- **La CI** (`.github/workflows/ci.yml`):
  - En cada push y pull request, corre lint, tipos y tests.
  - En un push a `main`, si todo pasa, mueve la rama `deploy` a ese commit. `deploy` es siempre la última versión que pasó los tests: no la toques a mano.
- **En la Pi:** cada 2 minutos se fija si `deploy` cambió. Si cambió, arma la imagen nueva mientras sigue corriendo la anterior y recién ahí reemplaza el contenedor. Unos minutos después del push, el cambio está en `/<nombre>/`.
- **Si la versión nueva falla:** si no compila, la Pi sigue con la anterior; si no arranca, vuelve sola a la anterior. Ese commit no se reintenta: se arregla con otro push.
- **Para volver a una versión anterior:** `git revert` del cambio en `main` y push.
- **Antes de pushear un cambio grande,** `npm run prod` levanta en la PC la misma imagen que va a correr en la Pi, contra la base de desarrollo.

## Llevar la app a un VPS

Si una app crece y la querés sacar de la Pi, la carpeta `vps/` la corre sola en un VPS. Como en la Pi, la imagen se arma en el VPS desde el repo, y la app se actualiza sola con cada push a `main`. No hay que cambiar código. Levanta tres contenedores:

- **La base:** Postgres 15, la misma versión que en la Pi.
- **La app.**
- **Caddy:** saca y renueva el certificado HTTPS, comprime las respuestas y lleva la raíz del dominio a `/<nombre>/`.

Hace falta un VPS con Docker, con los puertos 80 y 443 abiertos, y un dominio o subdominio que apunte a su IP.

1. **Acceso al repo:** en el VPS, una *deploy key* de solo lectura, igual que en la Pi:
   ```bash
   ssh-keygen -t ed25519 -N "" -f ~/.ssh/<nombre>_deploy
   cat ~/.ssh/<nombre>_deploy.pub   # pegala en el repo: Settings → Deploy keys, sin "Allow write access"
   ```
2. **El código:** clonalo con esa clave. La clave queda guardada en el clon, así que las actualizaciones la usan solas.
   ```bash
   git clone -c core.sshCommand="ssh -i ~/.ssh/<nombre>_deploy -o IdentitiesOnly=yes" \
     --branch deploy git@github.com:<usuario>/<repo>.git ~/<nombre>
   cd ~/<nombre>/vps
   ```
   Los pasos que siguen van en esa carpeta.
3. **Valores:** `cp .env.example .env` y completá el dominio y el nombre de la app (el mismo de `app.env`).
4. **La contraseña de la base:**
   ```bash
   mkdir -m 700 secrets
   openssl rand -hex 32 > secrets/db_password.txt
   ```
   La carpeta queda cerrada para los demás usuarios, pero el archivo no puede ser 600: la app corre con su propio usuario dentro del contenedor y no lo podría leer.
5. **Levantar:** `docker compose up -d`. La primera vez arma la imagen. La app queda en `https://<dominio>/<nombre>/` y arranca sola si el VPS se reinicia.
6. **Actualización automática:** `crontab -e` y agregá esta línea:
   ```
   */2 * * * * $HOME/<nombre>/vps/actualizar.sh 2>&1 | logger -t <nombre>
   ```
   Cada 2 minutos, `actualizar.sh` se fija si `deploy` cambió. Si cambió, arma la imagen nueva y reemplaza el contenedor. Si la versión nueva falla, sigue o vuelve con la anterior, igual que en la Pi.

**Si traés los datos de la Pi,** el paso 5 cambia. El restore tiene que ir antes de que la app arranque por primera vez; si no, la app crea las tablas vacías y el restore choca con ellas.

```bash
# En la Pi: el dump de la base de la app
docker exec global-postgres pg_dump -U <nombre> -Fc --no-owner --no-privileges <nombre> > app.dump
# Copialo al VPS, a la carpeta vps/ de la app, y ahí:
docker compose up -d --wait db
docker compose exec -T db pg_restore -U <nombre> -d <nombre> --no-owner --no-privileges < app.dump
docker compose up -d
```

La app ve que las migraciones ya están aplicadas y sigue como estaba. Después, en la Pi, `borrar-app <nombre>`.

**Después:**

- **Qué hizo la actualización:** `journalctl -t <nombre>`. Para actualizar sin esperar a cron: `./actualizar.sh`.
- **Backup de la base:** `docker compose exec -T db pg_dump -U <nombre> -Fc <nombre> > backup.dump`. Guardalo fuera del VPS.
- **Logs de la app:** `docker compose logs -f app`. Docker los rota solo, así que no llenan el disco.

## Para tener en cuenta

- **No corras `npm install` en Windows.** Las dependencias se instalan en el contenedor, que es Linux, y mezclarlas rompe el proyecto. Para agregar una, por ejemplo al front:
  `docker compose run --rm --no-deps dev npm install <paquete> -w web`
- **`npm test` usa las dependencias que instala `npm run dev`:** la primera vez, levantá `npm run dev` antes.
- **En desarrollo, si la página carga antes de que arranque el server,** Vite muestra un `ECONNREFUSED` en el log. Se arregla recargando.
- **Si cambiás `app.env`,** reiniciá `npm run dev`.
- **En Windows, `npm run lint` tarda unos 45 segundos,** por la carpeta compartida con Docker. En la CI tarda unos 5.
- **El `typescript` de la raíz es TypeScript 6, a propósito.** typescript-eslint todavía no funciona con TypeScript 7, así que la raíz instala la 6 con el alias que recomienda el equipo de TypeScript, y la usa solo ESLint. El server y el front compilan con la 7.
