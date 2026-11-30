-- Las sesiones del login: una fila por cada dispositivo con la sesión iniciada.
-- Salir borra la fila de ese dispositivo; dar de baja a un usuario o cambiarle
-- la contraseña borra todas las suyas.
CREATE TABLE sesiones (
  -- El hash SHA-256 del código que lleva la cookie, nunca el código
  token_hash  CHAR(64) PRIMARY KEY,
  usuario_id  INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  creada      TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  -- Se extiende cada vez que se usa: vence a los 7 días sin uso
  vence       TIMESTAMPTZ NOT NULL
);

CREATE INDEX sesiones_usuario_id ON sesiones (usuario_id);
