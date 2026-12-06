-- Ejemplo del template: conecta la tabla notas con la auditoría (migración 004).
-- Una tabla nueva se conecta igual, con estos dos triggers, en la misma migración
-- que la crea.
-- En una app nueva, borrá este archivo junto con 001_notas.sql.
CREATE TRIGGER notas_fecha_modificacion BEFORE UPDATE ON notas
  FOR EACH ROW EXECUTE FUNCTION poner_fecha_modificacion();
CREATE TRIGGER notas_historial AFTER INSERT OR UPDATE OR DELETE ON notas
  FOR EACH ROW EXECUTE FUNCTION registrar_cambio('id');
