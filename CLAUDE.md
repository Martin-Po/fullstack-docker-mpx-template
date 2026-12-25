# Reglas del código

Si la app es un juego en grupo, leer primero `docs/juegos.md`.

Valen para cada cambio. La versión que manda es la del template: si una regla cambia, se cambia ahí y se copia a las apps. La sección «Para depurar» es propia de cada repo.

## Una sola fuente de la verdad

- Antes de escribir una función, una constante o una validación, buscar si ya existe. Si hace lo mismo, se usa esa; si la necesitan dos archivos, va a `utils/`.
- Una regla se escribe una sola vez en el server, y todos los que la necesitan la importan de ahí (un controlador, un comando, otro modelo).
- Hay dos repeticiones a propósito:
  - La base repite lo importante (`CHECK`, `UNIQUE`) como última defensa.
  - La web puede avisar antes de enviar, pero decide el server. Lleva un comentario que dice de qué archivo del server sale, y las dos se cambian juntas.
- Lo que se puede calcular no se guarda aparte ni se calcula en dos lugares.
- Mismo nombre no es lo mismo que repetido: si dos funciones hacen cosas distintas, quedan separadas, con nombres que lo digan.

## Idempotencia

- Si el mismo pedido llega dos veces, el resultado es el mismo que si llegara una. Pasa de verdad: se guardó, se cortó la red antes de la respuesta y se tocó «Guardar» de nuevo.
- Los cambios de estado mandan el valor final (`{ baja: true }`), no «cambialo» ni «sumale uno».
- Un alta que no puede repetirse lo asegura la base con un `UNIQUE`, no solo una consulta previa.
- Deshabilitar el botón mientras se guarda ayuda, pero no alcanza.
- Lo que cambia varias tablas va en una transacción: entra todo o nada.

## Estados

- Lo que pasa por etapas lleva su estado en la base, con un `CHECK` de los valores posibles. Una acción que llega fuera de su etapa se rechaza.
- Si una fecha ya lo dice (sin fecha de pago está pendiente, con fecha está pagado), no se agrega otra columna: podrían contradecirse.
- Volver atrás cuando algo falla es trabajo de la transacción, no de un estado «en proceso», que puede quedar trabado.
- «Pendiente → en proceso → terminado o falló» se usa en trabajos largos o que dependen de algo de afuera (mandar un mail, cobrar), y siempre con una forma de retomar lo que quedó a medias.
- Un estado no evita un alta repetida: para eso, el pedido lleva un código único y la base lo asegura con un `UNIQUE`.

## Que se pueda seguir a mano

- El camino es siempre ruta → controlador (valida) → modelo (consulta). Sin capas de más ni efectos escondidos.

## Lo que sirve para otras apps

Al cerrar un cambio, ver si le sirve a otra app:

- Si sirve el código, se propone pasarlo al template.
- Si el código no se puede pasar, pero dejó algo aprendido, va como regla en este archivo, en el template.
- Si es solo de juegos en grupo, va a la guía de juegos del template (`docs/juegos.md`).
- El template es público: nada de datos, nombres ni direcciones del proyecto.

## Cómo se depura

- Si un cambio toca algo de «Para depurar», se arregla en ese mismo cambio y se saca de la lista. No se sale a arreglar el resto.
- Si aparece otra repetición o un alta que duplica, y no es parte del cambio, se anota en la lista.
- Lo que cambia la estructura de la base se consulta antes, aunque esté en la lista.

## Para depurar

- [ ] El formato del nombre de usuario está en `server/src/controllers/usuarios.ts` y en `server/src/usuarios-cli.ts` (el `CHECK` de la base queda).
- [ ] El mínimo de la contraseña (`MINIMO`) está dos veces en la web, en `CambiarClaveDialog.tsx` y en `Usuarios.tsx`: que quede una, con la referencia a `server/src/utils/password.ts`.
- [ ] `POST /notas` crea otra nota si el mismo pedido llega dos veces.
- [ ] El server y la web no comparten código: los tipos se escriben en los dos lados.
