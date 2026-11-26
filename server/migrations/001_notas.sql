-- Ejemplo del template: la tabla de notas.
-- En una app nueva, borrá este archivo antes del primer deploy, o usalo de base.
CREATE TABLE notas (
  id                  SERIAL PRIMARY KEY,
  titulo              VARCHAR(200) NOT NULL,
  contenido           TEXT NOT NULL DEFAULT '',
  importante          BOOLEAN NOT NULL DEFAULT false,
  fecha_alta          TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_modificacion  TIMESTAMPTZ DEFAULT NULL
);
