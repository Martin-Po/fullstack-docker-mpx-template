-- Los usuarios del login. Se crean con el comando de usuarios:
--   npm run usuarios -- crear <usuario> --nombre <nombre>
-- Si la app no usa login, la tabla queda vacía y no molesta.
CREATE TABLE usuarios (
  id             SERIAL PRIMARY KEY,
  -- Siempre en minúscula: «Ana» y «ana» son el mismo usuario
  username       VARCHAR(50) NOT NULL UNIQUE CHECK (username ~ '^[a-z0-9._-]{3,50}$'),
  nombre         VARCHAR(100) NOT NULL,
  apellido       VARCHAR(100) NOT NULL DEFAULT '',
  -- Nunca la contraseña: su hash (ver server/src/utils/password.ts)
  password_hash  TEXT NOT NULL,
  rol            VARCHAR(20) NOT NULL DEFAULT 'usuario' CHECK (rol IN ('admin', 'usuario')),
  fecha_alta     TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  -- Con fecha de baja, el usuario ya no puede entrar
  fecha_baja     TIMESTAMPTZ DEFAULT NULL
);
