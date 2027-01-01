# Template fullstack (MPX)

Base para apps rápidas: Express, React y Postgres, en un solo contenedor por app.
Cada app vive bajo su propia ruta (`/demo/`, `/otra-app/`...) y se publica sola al hacer push a `main`.

## Qué trae

- **Server:** Node 26, Express 5 y TypeScript estricto. SQL escrito a mano con `pg`, migraciones en `.sql`, validación con zod y logs con winston.
- **Front:** React 19, Vite 8, MUI 9 con modo claro, oscuro y del sistema, React Router y axios.
- **Tests:** Vitest. Los del server corren contra un Postgres de prueba; los del front, con Testing Library.
- **Calidad:** ESLint, chequeo de tipos y una CI en GitHub Actions que también compila la app.
- **Producción:** cada push a `main` que pasa los tests se publica solo en la Pi, que arma la imagen allá mismo, y las pestañas que quedaron abiertas avisan que hay una versión nueva. Si una app crece, `vps/` la lleva a un VPS propio.
- **Login opcional:** usuarios propios de la app, sesión en una cookie, pantalla para entrar y una pantalla para que el admin maneje los usuarios. Se activa o se apaga con `LOGIN` en `app.env`.
- **Página de muestra:** cada pantalla en los casos difíciles de provocar (vacía, cargando, con error), con un botón para cada uno.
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
- **Tu usuario:** con el login activo (`LOGIN=si`, el valor que trae), la app pide usuario y contraseña, y no hay ninguno de fábrica. Creá el tuyo con `npm run usuarios -- crear <usuario> --nombre <nombre> --admin` (ver [Login](#login)).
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
| `npm run usuarios -- <acción>` | Crea y administra los usuarios del login en la base local (ver [Login](#login)). |

## Cómo está organizado

```
CLAUDE.md             las reglas del código y lo que falta depurar
docs/juegos.md        la guía para hacer un juego en grupo; si la app no es un juego, se borra
app.env               el nombre de la app (el único lugar donde va) y si usa login
compose.yml           solo para la PC: la base, el entorno de desarrollo y la prueba de producción
Dockerfile            la imagen de producción
scripts/setup.mjs     genera los secretos locales
vps/                  para correr la app sola en un VPS, fuera de la Pi

server/
  src/index.ts        arranque: espera la base, migra y recién ahí atiende pedidos
  src/app.ts          Express: rutas, login, front compilado y manejo de errores
  src/usuarios-cli.ts el comando para administrar los usuarios del login
  src/controllers/    las rutas de cada recurso (login.ts: entrar, salir y la sesión;
                      usuarios.ts: la pantalla de usuarios del admin)
  src/models/         el SQL de cada recurso (usuarios.ts y sesiones.ts: el login)
  src/utils/          configuración, base, logger, middleware, migrador, contraseñas,
                      cookie de sesión y límite de intentos
  migrations/         archivos .sql numerados
  scripts/            seed y prune
  tests/

web/
  index.html          el título de la pestaña
  public/             el favicon
  src/main.tsx        tema, avisos y router
  src/App.tsx         las páginas de la app
  src/theme.ts        colores, fuente y modo oscuro
  src/components/     pantallas y piezas de la interfaz (LoginForm.tsx: la pantalla para entrar;
                      Usuarios.tsx: la de usuarios, para el admin)
  src/services/       las llamadas a la API, con axios
  src/context/        el aviso global (useAlert) y la sesión (useSesion)
  muestra.html        la página de muestra, solo en desarrollo
  src/muestra/        sus casos, con datos inventados, y el server falso que los contesta
  src/tests/          setup.ts: lo común a todos los tests; espera hasta 3 s a que aparezca algo
```

## La página de muestra

Con `npm run dev`, en http://localhost:5173/demo/muestra.html. Arriba hay un botón para cada caso (sin notas, cargando, error al cargar, sesión vencida…) y otro para verla con el ancho de un celular. Abajo va la app de verdad, sin copias: lo que se ve ahí es lo que se publica. Tocar otra vez el mismo botón empieza el caso de nuevo.

Sirve para revisar cómo queda una pantalla antes de escribir sus tests, sobre todo lo que cuesta provocar a mano.

- **Cómo funciona:** no usa el server ni la base. `web/src/muestra/server.ts` contesta todos los pedidos de axios, así que los servicios y las pantallas no cambian.
- **Para agregar un caso:** sumalo a `casos` en `web/src/muestra/casos.ts`, con lo que tiene que contestar cada pedido. Lo que no dice el caso lo contesta `rutasDeSiempre`. Con `pagina`, abre otra página de la app.
- **Datos:** siempre inventados, porque se suben con el repo.
- **En producción no está:** el build arma solo `index.html`.

## Crear una app desde el template

1. **Repo:** generá un repo nuevo desde este en GitHub, con *Use this template*, y clonalo.
2. **Nombre:** cambialo en `app.env`, solo con minúsculas, números y guiones. De ahí salen la ruta de la app (`/<nombre>/`), la de la API (`/<nombre>/api/`) y el nombre de la base en producción.
3. **Nombre visible:** el título de la pestaña va en `web/index.html` y el de la barra, en `web/src/components/structures/HomeStructure.tsx`; ese nombre es también el link al inicio. El ícono es `web/public/favicon.svg`.
4. **Colores:** van en `web/src/theme.ts`. Alcanza con el `main` de cada color, para el modo claro y para el oscuro. En los componentes, usá siempre los colores del tema (`color="primary"`, `sx={{ color: 'text.secondary' }}`) y nunca un hex: así el modo oscuro anda solo.
5. **El ejemplo `notas`:** sacalo o usalo de base, como se explica abajo. En `CLAUDE.md` quedan las reglas del código: de su lista «Para depurar», sacá lo de `notas`.
6. **Login:** decidí si la app lo usa, con `LOGIN=si` o `LOGIN=no` en `app.env` (ver [Login](#login)).
7. **Probar:** `npm run setup` y `npm run dev`. Con login, creá tu usuario con `npm run usuarios`.
8. **Primer push a `main`:** si pasan los tests, la CI crea la rama `deploy`, que es la que publica la Pi.
9. **Publicar en la Pi:** lo hace la plataforma de la Pi, que vive en el repo `infra`:
   - Corré `~/infra/bin/nueva-app <nombre> <usuario/repo>`. Por defecto, desde afuera de casa Nginx pide su clave antes de llegar a la app; con `--publica`, no (ver [Login](#login), «En la Pi: la clave de Nginx»).
   - La primera vez muestra una *deploy key*: pegala en el repo, en *Settings → Deploy keys*, sin *Allow write access*, y corré el mismo comando otra vez. La clave solo sirve para leer este repo.
   - Crea la base, el secreto, la ruta y el contenedor. La app queda en `/<nombre>/`.
   - Con login, creá tu usuario. Desde la PC: `ssh -t raspi infra/bin/usuarios-app <nombre> crear <usuario> --nombre <nombre> --admin`.

   Desde ahí, cada push a `main` se publica solo.

## Sacar el ejemplo `notas`

En el server:

- **Las migraciones:** `server/migrations/001_notas.sql` y `005_notas_auditoria.sql` se borran antes del primer deploy. Si la app ya se publicó, no las borres: agregá una migración nueva con `DROP TABLE notas;`.
- **El código:** borrá `server/src/models/notas.ts` y `server/src/controllers/notas.ts`, y en `server/src/app.ts` sacá el import de `notasRouter` y su `app.use`.
- **El test:** `server/tests/notas_api.test.ts`.
- **El seed:** en `server/scripts/seed.ts`, cambiá los ejemplos por los de tu app. Si no lo vas a usar, borralo junto con el script `db:seed` de `server/package.json` y del `package.json` de la raíz.

En el front:

- **Los archivos:** `web/src/components/Notas.tsx`, `web/src/components/NotaForm.tsx`, `web/src/services/notas.ts` y `web/src/tests/Notas.test.tsx`.
- **La página principal:** en `web/src/App.tsx`, la ruta `/` muestra `<Notas />`. Cambiala por tu página.
- **La página de muestra:** en `web/src/muestra/casos.ts`, cambiá las notas y sus casos por los de tu app, y lo mismo en `web/src/tests/Muestra.test.tsx`.

Después, `npm run lint`, `npm run typecheck` y `npm test` muestran si quedó algo colgado.

## Base de datos

- **Cambios en la base:** agregá un archivo en `server/migrations` con el número siguiente, por ejemplo `006_agregar_categoria.sql`. Al arrancar, la app aplica las que falten, cada una entera o nada.
- **Una migración ya aplicada no se edita:** para cambiar algo, se agrega otra.
- **Auditoría:** la base guarda sola cada alta, cambio y borrado en la tabla `historial_cambios`, con cómo estaba la fila y cómo quedó, y pone sola la `fecha_modificacion`. Lo arma `004_auditoria.sql`.
  - **Para conectar una tabla nueva:** que tenga `fecha_alta` y `fecha_modificacion`, como `notas`, y en la misma migración que la crea, los dos triggers de `005_notas_auditoria.sql` con el nombre de la tabla. Si la clave es compuesta, se pasan sus columnas: `registrar_cambio('nota_id', 'etiqueta_id')`.
  - **Para ver la historia de una fila:** `SELECT fecha, accion, antes, despues FROM historial_cambios WHERE tabla = 'notas' AND registro_id = '3' ORDER BY id;`
  - **`usuarios` y `sesiones` no se conectan:** el historial guardaría una copia del hash de cada contraseña, y las sesiones cambian todo el tiempo.
- **El SQL de cada recurso** va en `server/src/models/`, siempre con parámetros (`$1`, `$2`...) y nunca armando el texto con los datos.
- **Para conectarte con un cliente como DBeaver** mientras corre `npm run dev`: `localhost:5432`, con usuario y base `app`. La contraseña está en `secrets/db_password.txt`. Si le diste a la app otro puerto con `DB_PUERTO_PC`, es ese (ver [Si el puerto 5432 está ocupado](#si-el-puerto-5432-está-ocupado)).
- **Los tests** usan siempre la base `app_test`, nunca la de desarrollo.
- **Un valor repetido:** si un `INSERT` o un `UPDATE` choca con una columna `UNIQUE`, `esRepetido(error)` de `server/src/utils/db.ts` lo reconoce, para responder con un mensaje claro en vez de un error 500. Con el nombre de la restricción, `esRepetido(error, 'usuarios_username_key')`, solo si fue en esa. Así lo usa `create` en `server/src/models/usuarios.ts`.

### Si el puerto 5432 está ocupado

La base de desarrollo se publica en tu PC en el puerto 5432, solo para DBeaver. Si otra app tiene su base levantada en ese puerto, o hay un Postgres instalado en la PC, `npm run dev` y `npm test` no arrancan: Docker dice «port is already allocated».

Para evitarlo, cada app puede usar su propio puerto, con la variable `DB_PUERTO_PC` (si no está, es el 5432):

- **Para que quede:** creá en la raíz del proyecto un archivo `.env`, que git ignora, con la línea `DB_PUERTO_PC=5433` (un número distinto para cada app). Docker Compose lo lee solo, en cada comando.
- **Para una sola vez:** en Git Bash, `DB_PUERTO_PC=5433 npm run dev`; en PowerShell, `$env:DB_PUERTO_PC=5433` y después `npm run dev`.

Es solo el puerto de tu PC, el que va en DBeaver: adentro de Docker la app sigue llegando a la base en `db:5432`, y la CI y la Pi no lo usan.

## Secretos

- **Dónde están:** son archivos en `secrets/`, que git ignora, y los genera `npm run setup`. Hoy hay uno solo: `db_password`. Hay otro opcional, `clave_interna`, que se crea a mano si hace falta (ver [Que otro programa maneje los usuarios](#que-otro-programa-maneje-los-usuarios)).
- **Cómo los lee la app:** de `/run/secrets/<nombre>`, donde los monta Docker. Si el archivo no está, los toma de la variable de entorno; así corren los tests en la CI.
- **Para agregar uno:** sumalo a la lista `SECRETS` de `scripts/setup.mjs`, a `secrets:` en `compose.yml` y a `server/src/utils/config.ts`.
- **Nunca van en el código ni en `app.env`.**

## Login

Con `LOGIN=si` en `app.env`, que es el valor que trae, la app tiene usuarios propios: pide usuario y contraseña antes de mostrar cualquier página, y en la barra el nombre de quien entró abre el menú de la cuenta, con «Cambiar contraseña» y «Salir», y para un admin también «Usuarios». Con `LOGIN=no`, la app anda abierta, sin pedir nada, como si el login no existiera; las tablas se crean igual y quedan vacías.

### Los usuarios

No hay registro abierto ni usuarios de fábrica: el primer admin se crea con el comando de usuarios, y después un admin puede manejar el resto desde la app (ver [La pantalla de usuarios](#la-pantalla-de-usuarios)). El comando pide la contraseña dos veces, sin mostrarla, y nunca va escrita en la línea del comando (así no queda en el historial). Tiene que tener al menos 8 caracteres.

| Acción | Qué hace |
| --- | --- |
| `crear <usuario> --nombre <nombre> [--apellido <apellido>] [--admin]` | Crea un usuario. Con `--admin`, con rol admin; si no, `usuario`. |
| `listar` | Muestra todos, con su rol y si están activos o de baja. |
| `clave <usuario>` | Le cambia la contraseña y cierra todas sus sesiones. Para la propia, también está «Cambiar contraseña» en la app. |
| `baja <usuario>` | Ya no puede entrar, y se cierran sus sesiones. El usuario no se borra. |
| `alta <usuario>` | Vuelve a poder entrar. |

Dónde se corre:

- **En la PC:** `npm run usuarios -- crear ana --nombre Ana --admin`, contra la base local.
- **En la Pi:** `~/infra/bin/usuarios-app <nombre> crear ana --nombre Ana --admin`. Desde la PC, con `ssh -t` y sin `~`: `ssh -t raspi infra/bin/usuarios-app <nombre> …`. Es un atajo de `docker exec -it app-<nombre> node server/dist/usuarios-cli.js …`.
- **En un VPS:** en la carpeta `vps/`, `docker compose exec app node server/dist/usuarios-cli.js crear ana --nombre Ana --admin`.

El usuario se escribe siempre en minúscula: «Ana» y «ana» son el mismo. Lleva de 3 a 50 caracteres: letras sin acento, números, punto, guion o guion bajo.

Para pedir la contraseña sin mostrarla, el comando necesita una terminal de verdad. Si en Git Bash dice «the input device is not a TTY», corrélo en PowerShell o en Windows Terminal.

### La pantalla de usuarios

Un admin tiene «Usuarios» en el menú de la cuenta: lo mismo que el comando, desde la app (también desde el celular).

- **La lista:** todos los usuarios, con su rol y si están de baja.
- **Crear usuario:** con su usuario, nombre, apellido, si es admin y una contraseña que escribe el admin. La contraseña se ve mientras se escribe, para poder dictarla o copiarla sin errores; el usuario después la cambia desde el menú de su cuenta.
- **Contraseña nueva,** para el que se olvidó la suya: se le cierran las sesiones abiertas y entra con la nueva.
- **Dar de baja** (con confirmación) **y de alta,** igual que el comando.
- **Su propio usuario no se toca desde acá:** su contraseña la cambia desde el menú de la cuenta, que pide la actual, y no se puede dar de baja a sí mismo, así la app no se queda sin admin por error.

La API es `/<nombre>/api/usuarios` (`server/src/controllers/usuarios.ts`), con `middleware.soloAdmin`: a cualquier otro usuario le responde 403. Con `LOGIN=no` no hay admin, así que no le responde a nadie.

### Cómo funciona

- **Entrar** (`POST /<nombre>/api/login`) crea una sesión y la guarda en una cookie:
  - *httpOnly*: el JavaScript de la página no la puede leer.
  - `SameSite=Strict`: otro sitio no la puede usar para hacer pedidos en tu nombre.
  - Solo vale para la ruta de la app, porque todas las apps comparten la dirección de la Pi.
  - Vence a los 7 días sin usarla, o los que diga `SESION_DIAS` en `app.env`. Mientras se usa, se renueva.
- **La base** guarda el hash del código de cada sesión, nunca el código. Las contraseñas se guardan con scrypt.
- **Salir** (`POST /<nombre>/api/logout`) cierra la sesión de ese dispositivo; las de otros dispositivos siguen.
- **Cambiar la propia contraseña** (`POST /<nombre>/api/clave`, desde el menú de la cuenta) pide la actual y la nueva. Cierra las sesiones de los otros dispositivos y deja abierta la de este.
- **Límite de intentos:** con 5 intentos fallidos seguidos para un usuario, el login queda bloqueado 15 minutos, aunque la contraseña sea correcta. Cuentan también los usuarios que no existen, así el bloqueo no delata cuáles existen. Equivocarse con la actual al cambiar la contraseña suma a la misma cuenta, y el bloqueo frena las dos cosas: si no, quien use una sesión que quedó abierta podría probar contraseñas sin freno.
- **El mismo error para todo:** un usuario que no existe, uno dado de baja y una contraseña mala dan el mismo «Usuario o contraseña incorrectos.» y tardan lo mismo.
- **Si la sesión vence** mientras se usa la app, el próximo pedido a la API vuelve al login con un aviso.
- **Si delante de la app hay otra puerta** (un proxy con su propia entrada) y deja de pasar con la página abierta, tiene que contestar 401 con `{ "puerta": true }`. La página se recarga, para que la puerta muestre su entrada, en vez de pedir la contraseña de la app.

### Qué queda protegido

Con login, **toda la API pide sesión**, salvo `/<nombre>/api/health` (lo consulta Docker), el login mismo y las rutas que se monten como públicas a propósito (ver [Páginas públicas con login](#páginas-públicas-con-login)). Una ruta nueva nace protegida: no hay que acordarse de protegerla.

- **En el server,** cada pedido con sesión trae el usuario en `request.usuario` (username, nombre, apellido y rol).
- **Para una ruta solo de admins,** agregá `middleware.soloAdmin`:
  ```ts
  notasRouter.delete('/:id', middleware.soloAdmin, async (request, response) => { ... })
  ```
- **En el front,** `useSesion()` da `usuario` y `salir()`. La página en sí (HTML, JavaScript) se sirve a cualquiera: no tiene datos, los datos vienen de la API.

### Páginas públicas con login

A veces una parte de la app tiene que verse sin entrar, aunque el resto pida login: por ejemplo, una página pública de resultados. Se hace en dos lugares, y los dos hacen falta:

- **La API, en `server/src/app.ts`:** el router se monta donde dice «Las rutas públicas van acá», después del login y antes de `middleware.requerirSesion`. Todo lo que se monta antes de `requerirSesion` se usa sin sesión; lo que va después, no.
  ```ts
  app.use(`${config.BASE_PATH}/api/resultados`, resultadosRouter)
  ```
  Si alguien entró, la ruta igual tiene su usuario en `request.usuario`: puede mostrar algo más a los que entraron, o frenar alguna acción con un 401 si no hay usuario.
- **La página, en `web/src/App.tsx`:** la ruta se declara fuera de `<Route element={<ConUsuario />}>`, que es el que muestra el formulario para entrar a quien no tiene sesión.
  ```tsx
  <Route path="/resultados" element={<Resultados />} />
  ```

Ojo con lo que devuelven esas rutas: lo ve cualquiera que tenga el link. Y en la Pi, si la app tiene clave de Nginx, desde afuera de casa se pide igual (ver [En la Pi: la clave de Nginx](#en-la-pi-la-clave-de-nginx)).

### Que otro programa maneje los usuarios

Sirve si tenés varias apps y un panel aparte para manejar los usuarios de todas. Es opcional y viene apagado.

- **Se prende con un secreto,** `clave_interna`, de 32 caracteres o más: el archivo `/run/secrets/clave_interna`, o la variable `CLAVE_INTERNA`. Sin él, o con `LOGIN=no`, la entrada no existe.
- **La entrada** es `/<nombre>/api/interno/usuarios`: las mismas rutas de la pantalla de usuarios (ver la lista, crear, cambiar la contraseña, dar de baja y de alta), con las mismas reglas. En vez de una sesión pide la clave, en el header `X-Clave-Interna`.
- **También deja entrar sin escribir la contraseña:** `POST /<nombre>/api/interno/usuarios/<usuario>/pase`, con `{"recordar": true}`, devuelve un pase que sirve una sola vez y por un minuto. El panel manda al navegador a `/<nombre>/api/entrar?pase=...`, y la app abre la sesión de ese usuario, igual que con la contraseña. Con `recordar` en `false`, la sesión se borra al cerrar el navegador.
- **Le avisa al panel quién quedó recordado** en ese navegador: con la clave puesta, la app deja otra cookie, `recuerda_<nombre>`, con el nombre de usuario. No sirve para entrar.
- **La clave no sirve para nada más** de la API, y la sesión de un admin no la reemplaza.
- **Es para la red interna.** Quien tenga la clave maneja todos los usuarios, también a los admins: usá una distinta en cada app, y que el proxy no deje pasar `/<nombre>/api/interno` desde afuera. En la Pi, el repo `infra` ya lo cierra, y `clave-interna <nombre>` crea la clave.

### `http` y `https`

La cookie lleva la marca `Secure`, que la hace viajar solo cifrada, cuando se entró por `https`: el link público de la Pi o un VPS. En casa se entra por `http`, y ahí no se puede marcar, porque el navegador no la guardaría. Por eso, al entrar desde casa, la contraseña viaja sin cifrar por tu red. Si te preocupa, en casa usá también el link `https`.

### En la Pi: la clave de Nginx

En la Pi, Nginx puede pedir su propia clave, la del cartelito del navegador, antes de llegar a la app. Esa clave pide `nueva-app` por defecto, solo desde afuera de casa; con `--publica`, no la pide. Es independiente del login de la app, y se elige por app:

| La app | `LOGIN` | Clave de Nginx | Desde afuera de casa se entra con |
| --- | --- | --- | --- |
| Solo para vos, sin usuarios | `no` | sí (`nueva-app` normal) | La clave de Nginx |
| Con usuarios propios | `si` | sí (`nueva-app` normal) | La clave de Nginx y después el login de la app |
| Para gente que no debe tener la clave compartida | `si` | no (`nueva-app --publica`) | Solo el login de la app |

La clave de Nginx es una barrera muy buena: sin ella, desde internet no se llega a la app. Pero no tiene límite de intentos ni salir, y es una sola para todas las apps. Por eso, con login, lo más seguro es tener las dos, y dejar solo el login para las apps que tienen que usar personas de afuera.

Para cambiarlo en una app que ya existe: `~/infra/bin/clave-nginx <nombre> si|no`. Sin `si` ni `no`, muestra cómo está.

## Producción

- **La imagen:** el server sirve la API en `/<nombre>/api/` y el front compilado en `/<nombre>/`. Corre sin root y Docker chequea `/<nombre>/api/health` cada 30 segundos.
- **La CI** (`.github/workflows/ci.yml`):
  - En cada push y pull request, corre lint, tipos y tests, y compila el server y el front igual que el Dockerfile. Así, un error que solo aparece al compilar frena en la CI y no recién en la Pi.
  - En un push a `main`, si todo pasa, mueve la rama `deploy` a ese commit. `deploy` es siempre la última versión que pasó los tests: no la toques a mano.
- **En la Pi:** cada 2 minutos se fija si `deploy` cambió. Si cambió, arma la imagen nueva mientras sigue corriendo la anterior y recién ahí reemplaza el contenedor. Unos minutos después del push, el cambio está en `/<nombre>/`.
- **Si la versión nueva falla:** si no compila, la Pi sigue con la anterior; si no arranca, vuelve sola a la anterior. Ese commit no se reintenta: se arregla con otro push.
- **Para volver a una versión anterior:** `git revert` del cambio en `main` y push.
- **Aviso de versión nueva:** después de un deploy, una pestaña que quedó abierta (sobre todo en el celular) sigue con el JavaScript viejo hasta que se recarga. Por eso:
  - **El server** manda en cada respuesta de la API la versión del front que sirve, en el header `X-Version`: el comienzo del hash del `index.html` compilado, que cambia con cada build porque lleva los nombres de los assets. La calcula al arrancar. En desarrollo no hay front compilado, así que no hay versión.
  - **El front** (`web/src/components/NuevaVersion.tsx`) se acuerda de la primera versión que ve. Si una respuesta trae otra, muestra abajo «Hay una versión nueva de la app.» con un botón «Recargar». No bloquea nada y queda hasta que se recarga.
  - **Al volver a la pestaña** (por ejemplo, al desbloquear el celular), pregunta una vez, con el health, así se entera sin tener que tocar nada.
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
   - Con login, creá tu usuario: `docker compose exec app node server/dist/usuarios-cli.js crear <usuario> --nombre <nombre> --admin`. En el VPS todo va por `https`, así que la cookie de sesión sale siempre marcada `Secure`.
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
- **Si `npm run dev` o `npm test` dicen «port is already allocated»** por el 5432, otra app tiene su base levantada: ver [Si el puerto 5432 está ocupado](#si-el-puerto-5432-está-ocupado).
- **En desarrollo, si la página carga antes de que arranque el server,** Vite muestra un `ECONNREFUSED` en el log. Se arregla recargando.
- **Si cambiás `app.env`,** reiniciá `npm run dev`.
- **En Windows, `npm run lint` tarda unos 45 segundos,** por la carpeta compartida con Docker. En la CI tarda unos 5.
- **Cada test del front puede tardar hasta 15 segundos** (`testTimeout` en `web/vite.config.ts`). El límite de Vitest es 5, y con la máquina cargada un test que llena un formulario entero lo pasaba y fallaba sin estar mal.
- **El `typescript` de la raíz es TypeScript 6, a propósito.** typescript-eslint todavía no funciona con TypeScript 7, así que la raíz instala la 6 con el alias que recomienda el equipo de TypeScript, y la usa solo ESLint. El server y el front compilan con la 7.
