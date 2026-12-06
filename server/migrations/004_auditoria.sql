-- Auditoría: la tabla historial_cambios y dos funciones que cada tabla nueva
-- conecta a sí misma con un trigger. Así la base lo hace sola y no depende de
-- que la app se acuerde.
--
-- 1) poner_fecha_modificacion(): antes de cada UPDATE, si la fila cambió, pone
--    fecha_modificacion en la fecha y hora actual. Si nunca se editó, queda NULL.
--    La tabla tiene que tener la columna fecha_modificacion.
--
--      CREATE TRIGGER notas_fecha_modificacion BEFORE UPDATE ON notas
--        FOR EACH ROW EXECUTE FUNCTION poner_fecha_modificacion();
--
-- 2) registrar_cambio(<columnas de la clave>): después de cada alta, cambio o
--    borrado, guarda en historial_cambios cómo estaba la fila y cómo quedó.
--    Un UPDATE que no cambia nada no deja registro. Recibe la columna que
--    identifica la fila, o varias si la clave es compuesta.
--
--      CREATE TRIGGER notas_historial AFTER INSERT OR UPDATE OR DELETE ON notas
--        FOR EACH ROW EXECUTE FUNCTION registrar_cambio('id');
--
--      CREATE TRIGGER nota_etiquetas_historial AFTER INSERT OR UPDATE OR DELETE ON nota_etiquetas
--        FOR EACH ROW EXECUTE FUNCTION registrar_cambio('nota_id', 'etiqueta_id');
--
-- El ejemplo notas se conecta en 005_notas_auditoria.sql. usuarios y sesiones no
-- se conectan: el historial guardaría una copia del hash de cada contraseña, y las
-- sesiones cambian todo el tiempo.

CREATE TABLE historial_cambios (
  id           BIGSERIAL PRIMARY KEY,
  tabla        TEXT NOT NULL,
  -- El valor de la clave de la fila; si es compuesta, los valores unidos con «:»
  registro_id  TEXT NOT NULL,
  accion       TEXT NOT NULL CHECK (accion IN ('alta', 'cambio', 'borrado')),
  fecha        TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  -- La fila entera antes y después: en un alta no hay antes, en un borrado no hay después
  antes        JSONB,
  despues      JSONB
);

-- Para ver rápido la historia de una fila
CREATE INDEX historial_cambios_registro ON historial_cambios (tabla, registro_id);

CREATE FUNCTION poner_fecha_modificacion() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW IS DISTINCT FROM OLD THEN
    NEW.fecha_modificacion := CURRENT_TIMESTAMP;
  END IF;
  RETURN NEW;
END;
$$;

CREATE FUNCTION registrar_cambio() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  antes        JSONB;
  despues      JSONB;
  fila         JSONB;
  registro_id  TEXT;
BEGIN
  IF TG_NARGS = 0 THEN
    RAISE EXCEPTION 'registrar_cambio necesita la columna que identifica la fila (trigger % de %)',
      TG_NAME, TG_TABLE_NAME;
  END IF;

  IF TG_OP <> 'INSERT' THEN
    antes := to_jsonb(OLD);
  END IF;
  IF TG_OP <> 'DELETE' THEN
    despues := to_jsonb(NEW);
  END IF;

  -- La fecha de modificación cambia sola en cada edición: por sí sola no es un cambio
  IF TG_OP = 'UPDATE' AND (antes - 'fecha_modificacion') = (despues - 'fecha_modificacion') THEN
    RETURN NEW;
  END IF;

  fila := COALESCE(despues, antes);
  SELECT string_agg(fila ->> c.columna, ':' ORDER BY c.orden)
    INTO registro_id
    FROM unnest(TG_ARGV) WITH ORDINALITY AS c(columna, orden);

  INSERT INTO historial_cambios (tabla, registro_id, accion, antes, despues)
  VALUES (
    TG_TABLE_NAME,
    registro_id,
    CASE TG_OP WHEN 'INSERT' THEN 'alta' WHEN 'UPDATE' THEN 'cambio' ELSE 'borrado' END,
    antes,
    despues
  );

  RETURN NULL; -- En un trigger AFTER, lo que se devuelve no se usa
END;
$$;
