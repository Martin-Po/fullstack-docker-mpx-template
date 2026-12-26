# Guía para juegos en grupo

Para hacer con este template un juego que varias personas juegan a la vez, cada una con su celular y, si hay, una tele que muestra lo público. Junta lo decidido y corregido en juegos que ya se jugaron con gente. Leela antes de definir las reglas o la base.

Si tu app no es un juego, borrá este archivo y su mención en `CLAUDE.md` y en el README.

El template no trae este código: acá está la lógica. Los nombres de archivos son una propuesta de dónde poner cada cosa.

- [1. Antes de programar](#1-antes-de-programar)
- [2. Cómo se entra](#2-cómo-se-entra)
- [3. Personas y roles](#3-personas-y-roles)
- [4. Tiempo real](#4-tiempo-real)
- [5. El flujo de una partida](#5-el-flujo-de-una-partida)
- [6. Votaciones](#6-votaciones)
- [7. Sorteos y puntaje](#7-sorteos-y-puntaje)
- [8. Contenido y no repetir](#8-contenido-y-no-repetir)
- [9. La tele](#9-la-tele)
- [10. Base de datos](#10-base-de-datos)
- [11. Código y pruebas](#11-código-y-pruebas)
- [12. Animaciones](#12-animaciones)
- [13. La página de muestra](#13-la-página-de-muestra)

## 1. Antes de programar

- **Las reglas, completas.** Buscar huecos con ejemplos concretos: uno no responde, hay empate, nadie vota, quedan menos del mínimo, se va el que tiene el papel clave.
- **Los puntajes, con números:** el mínimo, el máximo y un caso normal de una partida entera, y cuánto queda el primero del tercero. Así aparece rápido lo injusto.
- **Lo simple primero.** Si algo se resuelve con una regla del juego en vez de código, va la regla.
- **Mientras se juega, no se toca nada:** se anota, y se cambia después. Un deploy reinicia la app.

## 2. Cómo se entra

- **El link de la partida lleva un código** corto al azar (5 letras o números, sin los que se confunden, como O y 0). Nunca el id de la base: es correlativo y se adivina.
- **La tele muestra el link en texto y en QR.** El inicio tiene además un campo para poner solo el código, porque tipear un link con el control remoto es incómodo.
- **Si se entra por dos direcciones** (la red local y una de afuera), al crear la partida se elige para cuál es el QR. La cookie es de cada dirección: el que entró por una, en la otra entra de nuevo.
- **Con un solo server** se puede jugar en el mismo lugar, a distancia o mezclado.
- **Si Nginx pide clave desde afuera,** conviene que sea una propia del juego y no la compartida con otras apps.

## 3. Personas y roles

- **Llamala «partida», no «sesión»:** la tabla `sesiones` ya es la del login.
- **Admin:** crea la partida, puede echar y puede terminarla. Puede jugar, mirar o ninguna de las dos.
- **Usuario:** tiene cuenta, foto e historial entre partidas.
- **Invitado:** entra con un apodo, sin cuenta. No tiene historial entre partidas.
- **Espectador:** mira sin unirse. Ve solo lo público y no cuenta como jugador.
- **Lo que se ve depende del rol, no del aparato.** No hace falta detectar si es una PC o una tele.

### La pantalla para entrar

- **Usuario y contraseña primero.** «Solo mirar» va abajo, y «Entrar como invitado» es un botón chico al final. Con el campo del apodo a la vista, la gente escribía su nombre ahí y entraba como invitada sin darse cuenta, aunque tuviera usuario.
- **El que elige ser invitado ve antes lo que se pierde,** con «Tengo usuario» como botón principal.
- **El celular recuerda al último usuario** (nombre y usuario en `localStorage`, nunca la contraseña). Sin sesión, ofrece entrar con ese usuario o mirar. «Salir» o «No soy …» lo olvida. Si no, la misma persona queda separada en el historial.
- **El usuario elige su apodo en cada partida,** completo con el último que usó. Muchos entraban como invitados solo para cambiarse el nombre. Los puntos van a su usuario.

### Cómo se hace

- **Las rutas de la partida** (`/api/partidas/<código>/...`) se montan antes de `requerirSesion`, así responden sin login. Crear una partida pide admin.
- **El invitado** recibe una cookie `httpOnly` propia, distinta de la del login, con un token al azar. En la base se guarda solo su sha256.
- **Quién pide:** primero se mira la cookie de invitado y después la sesión. Al revés, el que está pasando de invitado a usuario dejaría de ser jugador por un momento.
- **El apodo no se repite en la partida,** sin importar mayúsculas ni tildes: lo asegura un índice único. Si está tomado, 409.
- **Unirse es idempotente:** si el que pide ya está en la partida, sigue siendo el mismo jugador.
- **De invitado a usuario en plena partida:** todo cuelga del id del jugador, así que alcanza con poner su `usuario_id` y borrar su `token_hash` en la misma fila. Conserva apodo, puntos y lo que ya jugó. El login va en un diálogo encima de lo que estaba haciendo. Si ese usuario ya está en la partida, sigue como invitado y se le avisa.

### La foto de perfil

- **Para sacarla:** `<input type="file" accept="image/*" capture="user">`. En el celular abre la cámara frontal. `getUserMedia` pide HTTPS, y en una red local se suele entrar por `http`.
- **El navegador la achica** (un cuadrado de 256 px en JPEG) antes de mandarla. El server mira los primeros bytes para saber si es una imagen: no confía en el tipo que dice el navegador.
- **Se guarda en la base** (`BYTEA`, con un máximo), así entra en los respaldos.
- **Su dirección lleva la versión** (`?v=`, la fecha del último cambio): el navegador la guarda y pide otra solo cuando cambia.
- **Se ofrece en la sala,** nunca en medio de una ronda, y se puede cambiar desde el menú de la cuenta. Si está solo en el inicio, nadie la ve: todos entran directo por el QR.
- Sin foto, se muestra la inicial.

## 4. Tiempo real

- **Las acciones son pedidos comunes** (responder, votar, «Listo»).
- **Los avisos van por SSE** (`EventSource`) y no llevan datos: solo dicen «cambió la partida».
- **Al recibir un aviso, cada uno pide su vista** (`GET /vista`), que el server arma según quién pide. **Es el punto más importante de seguridad:** lo secreto nunca sale hacia quien no debe verlo, ni escondido en la respuesta.
- **WebSocket no hace falta:** las acciones ya son pedidos, y SSE anda con el Nginx de siempre.

### Los avisos (`utils/avisos.ts`)

Guarda en memoria las conexiones de cada partida. Alcanza mientras haya un solo server.

```ts
response.set({
  'Content-Type': 'text/event-stream',
  'Cache-Control': 'no-cache',
  'X-Accel-Buffering': 'no', // que Nginx mande cada aviso en el momento
})
response.flushHeaders()
response.write('retry: 3000\n\n')
// Nginx corta lo que pasa 60 segundos en silencio
const senal = setInterval(() => response.write(': señal\n\n'), 25000)
// Para avisar: response.write('data: cambio\n\n')
```

- Al irse el navegador, se frena la señal y se saca la conexión. Al apagar el server se cierran todas: si no, no termina.
- **Quién está conectado sirve solo para mostrarlo** («sin conexión»). No decide nada: un celular bloqueado o en otra app también corta la conexión.

### Los relojes (`utils/relojes.ts`)

- **La hora de cierre de cada fase se guarda en la base,** y el server programa un `setTimeout` por partida para lo próximo que vence, con unos 50 ms de margen y `unref`.
- **Al arrancar, se reprograman todas las abiertas.** Lo que venció con el server apagado se cierra en ese momento.
- **La cuenta regresiva usa la hora del server:** la vista trae `ahora`, y cada pantalla suma la diferencia con su propio reloj.

### Avanzar la partida (`models/rondas.ts`)

Una sola función, `avanzar(partidaId)`, la usan las acciones y los relojes:

1. Abre una transacción y bloquea la fila de la partida (`FOR UPDATE`).
2. Repite «un paso» (cerrar una fase, abrir la que sigue, terminar) hasta que no cambia nada. Un paso puede encadenar otro.
3. Devuelve el próximo vencimiento.

Después de cada acción se llama a `actualizar(partidaId)`: avanza, programa el reloj y avisa a todos. Así, si el último voto y el reloj llegan juntos, la fase se cierra una sola vez. Cada acción también corre con la partida bloqueada, y si llega fuera de su fase responde 409.

### En la web (`PartidaContext`)

- Pide la vista al abrirse la conexión y con cada aviso. Si dos pedidos se cruzan, vale el último.
- Al unirse, abre la conexión de nuevo, para que el server la asocie al jugador.
- **Se reconecta sola:** si queda cerrada (un deploy, un 502), prueba cada 3 segundos y al volver a la pestaña, sin mostrar errores. El navegador no siempre reintenta.
- Si el código no existe, el navegador tampoco reintenta: se pide la vista igual, y su 404 dice qué pasó.

## 5. El flujo de una partida

- **Al crearla** se eligen las rondas y los tiempos, con valores por defecto, y quedan guardados en la partida.
- **Cada ronda arranca cuando están listos todos los que entraron,** conectados o no, con un mínimo de jugadores. Corre una cuenta de 10 segundos, grande, que se corta si alguno saca el «Listo» o entra otro. La hora de arranque se guarda en la base. Arrancar solo con los conectados, o por una espera, dejó gente afuera más de una vez.
- **El que llega tarde** entra en la ronda siguiente.
- **Todo tiene tiempo,** y se cierra antes si ya terminaron todos. Sin tiempo, uno que no responde traba la partida.
- **No actuar a tiempo tiene una consecuencia definida,** consistente con el resto de las reglas. Otra opción es una pausa en la que el admin da un minuto más o sigue sin el que falta.
- **Una sola tarea a la vez en el celular.** Cuando a uno le cambia la tarea, se oculta lo que usaba antes y queda un botón grande y de otro color. Si no, sigue tocando lo de antes.

### Echar, salir y terminar

Hace falta desde el primer día: si alguien deja de jugar, todos lo esperan en cada ronda.

- **El admin** tiene «Jugadores», a la vista y en cualquier momento, para echar a uno o terminar la partida. **Cada jugador** tiene «Salir de la partida». Todo pide confirmación.
- **El que está fuera** conserva sus puntos y puede volver con el mismo link.
- **La ronda sigue sin esperarlo.** Hay que definir qué pasa si se va el que tiene el papel clave: anular la ronda y jugar otra, o contar lo que ya se hizo.
- **Con una votación abierta,** se borran su voto y los que recibió, y esos votan de nuevo.
- **Terminar** guarda lo jugado. La ronda sin terminar no suma, y sin ninguna ronda terminada no gana nadie.
- **Cómo se hace:** echar y salir son la misma función, que marca al jugador como fuera. El que cuenta si ya terminaron todos ignora a los de afuera.

### Otra partida con los mismos

La nueva copia los valores de la que terminó y guarda de cuál viene (`anterior_id`, con `UNIQUE`: si la piden dos a la vez, es la misma). La vista de la que terminó dice cuál es la siguiente, y cada celular se une solo con su apodo o su usuario. La tele también pasa sola.

## 6. Votaciones

- **El voto es secreto:** se ve solo quién ya votó. Se puede cambiar hasta el cierre, y nadie se vota a sí mismo.
- **Cierra** cuando votaron todos o se acaba el tiempo. Sale el más votado, aunque tenga un solo voto.
- **Empate:** se vota de nuevo entre los empatados, con la mitad del tiempo, y ellos no votan. Si vuelven a empatar, o no queda quién desempate, sale uno por sorteo.
- **Aprobar varias opciones:** cada una se aprueba por separado con la mitad más uno de los que la pueden votar, `floor(n / 2) + 1`. El autor no vota la suya. No hay empates.
- **No dejes decidir a uno solo que compite por puntos:** le conviene votar en contra.
- **Una pausa para leer antes de votar.** Si se vota apenas aparecen las opciones, el primero apura a los demás. El server rechaza los votos antes de la apertura.
- **«Ninguna» tiene que verse como opción.** Que no marcar nada sea «ninguna» no se entiende.

## 7. Sorteos y puntaje

- **Rotar un rol oculto en orden filtra información:** por descarte se sabe a quién le toca. En su lugar, un sorteo con pesos: el que ya salió pesa `1 / (veces + 1)`. Nadie queda afuera, así que no se puede deducir.
- **Si el rol es una ventaja o una desventaja,** se compensa con tantas rondas como jugadores, además del sorteo con pesos.
- **Si varios comparten un secreto,** se muestra recién cuando no delata a los otros.
- **Los puntos extra, chicos** al lado de los principales: el foco sigue en el objetivo del juego.
- **Que se entienda que hay puntos:**
  - lo que está en juego va grande y siempre a la vista;
  - al cerrar la ronda, un cartel dice qué pasó y otro cuánto sumó cada uno, con tiempo para leerlo (el de los puntos, unos 7 segundos).
- **El puntaje no puede contradecir al cartel.** Si dice que ganó uno, los demás no suman en esa ronda.
- **Si hay que ajustar,** primero los puntos y no el sorteo, y recién después de jugar.

## 8. Contenido y no repetir

- **El que carga el contenido lo conoce.** Hay que decidir si juega o mira.
- **No repetir se mide con el historial de todas las partidas,** no solo con la actual: en la tercera de la noche ya se repite. Se mira qué vio cada uno de los que están, así con gente nueva se puede volver a usar todo.
- **Si el secreto está en una combinación** (por ejemplo, dos preguntas parecidas), lo que no se repite es el par, tampoco con los roles al revés. Con contenido que va en varios grupos, se usan primero las combinaciones que menos anulan a las demás.
- **Definí qué pasa cuando se acaba el contenido,** y avisalo antes de arrancar la ronda.
- **Las partidas jugadas de verdad no se borran:** su historial es lo que evita repetir.

### Elegir el contenido

- **Para decidir mucho en poco tiempo, una página que muestra una sola cosa por vez,** con un tilde y una cruz. Así se revisaron más de 200 pares de preguntas de una sentada.
  - Primero lo que ya está, después las sugerencias, y al final lo que quedó afuera.
  - Se edita solo lo que puede cambiar.
  - Se guarda en el navegador, tiene «Volver» y termina con un resultado para copiar.
  - Conviene poder cambiar un voto viejo sin deshacer los que siguen.
- **Se guarda también lo rechazado, con el motivo.** Enseña a proponer mejor y evita ofrecer dos veces lo mismo.
- **Se mira lo que contestó la gente, no la respuesta correcta.** Lo que nadie sabe suele andar mejor.
- **Con partidas jugadas, se mide.** Si con un contenido siempre pasa lo mismo (por ejemplo, descubren enseguida al del rol oculto), se revisa. Con pocas rondas puede ser casualidad.

### El historial

- Una página con la tabla de jugadores y cada partida ronda por ronda. Se calcula con lo que ya se guarda de cada ronda, sin tablas nuevas, y con la misma regla de ganadores que la pantalla final.
- **La misma persona se reconoce por su usuario.** Un invitado cuenta solo en su partida: juntar por apodo mezcla o separa mal.
- Hay que decidir qué es «ronda ganada» y si cuentan las partidas cortadas.

## 9. La tele

- **Es el mismo link con `?espectar`.** Muestra lo público en grande: el QR, quiénes están listos, la fase y el reloj, quién ya actuó, los puntajes y el ganador.
- **Nunca tiene scroll.** Ocupa el alto exacto (`100dvh`), sin la barra de la app. Para lo que varía, se busca por mitades el `zoom` más grande (hasta 1) con el que entra. Con `zoom`, y no `transform`, el contenido se reacomoda.
- **Algo que tiene que entrar entero, como un tablero:** el que lo contiene usa `container-type: size`, y adentro los tamaños van en `cqw`. Sirve igual para la tele y para el celular.
- **Probala con muchos jugadores** (9 o 10), en 1080p y en 720p: los nombres se cortan y las tarjetas no entran. Las listas de «Faltan …» nombran a pocos y después dicen cuántos.
- **El empate se tiene que ver:** los empatados con borde y los demás apagados.
- **Si se puede jugar sin tele,** el celular muestra también lo público.
- **El QR** va sobre fondo blanco, para que se lea en modo oscuro. En React, `qrcode.react`.
- **El sonido sale solo de la tele.** Con todos en el mismo lugar, los celulares sonando a la vez molestan. Lleva un botón para apagarlo, y ese navegador lo recuerda. El navegador no deja sonar hasta que alguien toca la pantalla: el botón tiene que decirlo («Tocá»).

## 10. Base de datos

Tablas comunes a casi cualquier juego:

- **`partidas`:** el código, quién la creó, los valores elegidos, el estado (`abierta` o `terminada`), la hora de arranque y de cuál viene. El código es único entre las abiertas.
- **`jugadores`:** de una partida. Tiene un usuario, o un apodo y el hash de su cookie; si está listo y si está fuera.
- **`rondas`:** la fase (con `CHECK`), su hora de cierre y el resultado. Única por partida y número.
- **`ronda_jugadores`:** quién juega cada ronda, su rol, cuándo quedó afuera y sus puntos.
- **`votaciones`, `votacion_candidatos` y `votos`:** un voto por votante; cambiarlo actualiza la fila. `CHECK (votante_id <> votado_id)`.

Los totales, los puestos y cuántas veces tuvo cada uno el rol se calculan: no se guardan. La auditoría va en el contenido que edita el admin, no en las tablas de la partida, que cambian todo el tiempo.

## 11. Código y pruebas

- **`utils/reglas.ts`:** las reglas como funciones puras (quién sale con estos votos, los puntos, los sorteos). El azar llega como parámetro, así los tests lo fijan.
- **`models/vista.ts`:** arma la vista según quién pide. Es el único lugar que decide qué es público.
- **`models/rondas.ts`:** las fases y `avanzar`, siempre en transacción.
- **`controllers/partidas.ts`:** crear, unirse, las acciones, la vista y los eventos.
- **En la web:** `PartidaContext` y componentes por fase, en `partida/` (el celular) y en `pantalla/` (la tele).

Qué probar:

- **Las reglas, sin base:** empates, nadie vota, el mínimo y muchos jugadores.
- **La API:** una ronda completa; el mismo pedido dos veces; una acción fuera de fase; que la vista de cada rol no lleve lo secreto; echar a alguien en cada fase.
- **Para que algo venza,** se pone la hora de cierre en el pasado y se llama a `actualizar`, sin esperar.
- **En la web,** jsdom no tiene `EventSource`: se reemplaza por uno de prueba.
- **Con reloj falso,** se avanza de a poco (100 ms): de un salto, los pasos no se encadenan.
- **Lo que se guarda en memoria del server** se mezcla entre tests si la base reinicia los ids.
- **Una partida entera en el navegador,** con el server de verdad sobre la base de los tests, la tele y dos celulares, antes de subir un cambio grande de pantallas. Encuentra lo que la muestra no: un nombre largo en el desempate, la página del celular que se ensancha.

## 12. Animaciones

- **El resultado se cuenta de a pasos,** con suspenso: qué pasó, a quién le fue bien o mal, los puntos y los puestos. Hasta su paso, los puntajes muestran los de antes; si no, la tabla cuenta el final.
- **Lo decisivo va último.** También se anima al que no sumó.
- **El paso sale de la hora del server,** así la tele y los celulares van juntos, y el que recarga sigue por donde iba. El server espera lo que dura la animación antes de abrir la fase siguiente. Como la duración está en los dos lados, un test compara los totales.
- **Alternativa más simple:** si hay una tele conectada, el celular muestra «¡Mirá la tele!» y espera.
- **Ningún paso puede mostrar algo que la vista todavía no hace público.**
- **Con «reducir movimiento»,** va directo al último paso.
- **Sin librerías:** alcanza con `keyframes` de CSS y `element.animate` para deslizar.
- **Cada voto se ve llegar,** de a uno, y mueve algo que todos entienden (una aguja, una barra). El decisivo, último y más lento.
- **Las fotos, grandes.** Con manos y pies dibujados alrededor del círculo, la cara de cada uno festeja, llora o se desmaya sin tocar la foto. Con poco dibujo, fue lo que más gustó.

### Elegir el estilo

1. **El concepto del juego, en palabras y confirmado,** antes de dibujar. Si no está claro, salen estilos lindos que cuentan otra cosa, y hay que tirarlos.
2. **Cuadros quietos** de dos o tres mundos distintos, todos con los mismos momentos.
3. **El material del que se eligió** (chapa, papel, madera), también en cuadros quietos. Es lo que le saca lo genérico.
4. **Recién ahí, la animación y el sonido,** en una muestra con un botón por momento.

Al pasarlo a la app, la lista de control sale de dos lados: de la app vieja, para no perder funciones, y de la muestra aprobada, para no perder detalles (el sonido y el fondo se olvidan fácil).

### El final de la partida

- **En la última ronda no se muestran los puntos antes.** Se pasa directo a la animación del ganador, y ahí se cargan. Si la tabla sale primero, ya no hay suspenso.
- **Nada lo adelanta:** ni el celular, ni un nombre más grande, ni un lugar distinto en la fila. El celular dice «Miren la tele» lo que dura la animación más larga y un poco más, con un botón para ver el resultado ya.
- **Varias animaciones, y a cada partida le toca una según su código.** Así no cansa, y el que recarga ve la misma.
- **Un solo dibujo final.** Una función pura arma los puestos, los empates y el gesto de cada uno, y cada animación es solo otra manera de llegar ahí. Agregar una no toca el resto.
- **Casos para mirar:** ganar por un punto o por mucho, empate en el primero, varios terceros, 4 y 10 jugadores.

Lo que ya hubo que corregir:

- Un `transform` en el padre deja la animación atrás de los vecinos, aunque tenga `zIndex`.
- Un `filter` en el padre también afecta lo que va adentro.
- Los envoltorios de cada efecto quedan siempre en el árbol. Si aparecen en un paso, React dibuja de nuevo lo de adentro y repite las animaciones anteriores.
- Lo que se mueve no puede agrandar el contenido (`overflow-x: clip`): si no, achica toda la tele y ensancha la página del celular.
- Una animación cortada a la mitad (alguien recarga, otra partida, «reducir movimiento») tiene que dejar todo en su lugar. Se prueba cortándola.

Cómo se mide que ande fluida:

- Los cuadros por segundo, con el procesador frenado 4 veces (`emulateCPUThrottling`) y el máximo de jugadores.
- Un navegador por caso: las pestañas de atrás se frenan solas y dan tiempos falsos.
- Lo que no se puede medir se dice: cómo suena, una tele de verdad y las fotos reales.

## 13. La página de muestra

El template ya trae una (ver «La página de muestra» en el README). En un juego sirve más que en ninguna otra app, porque casi todo es difícil de provocar a mano.

- **Orden de trabajo:** primero lo visual en la muestra, después las correcciones, y recién ahí los tests.
- **Casos:** una ronda común y otras con lo que casi nunca pasa junto (empates, muchos jugadores, nadie suma).
- **Desde dónde se mira:** la tele, el celular sin tele y el celular con tele.
- **Un botón por momento:** cada fase, el resultado, la ronda entera y el final con ganador.
- **También hay que reemplazar el `EventSource`,** además de los pedidos: cada botón arma una vista y avisa, como lo haría el server.
- **Los datos, inventados.** Los de una partida real no se suben.
