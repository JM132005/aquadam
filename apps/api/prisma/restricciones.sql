-- ─────────────────────────────────────────────────────────────────────────────
-- Restricciones de integridad que Prisma no expresa (14.4: "BD con restricciones pertinentes").
-- Se añaden al final de la migración inicial:
--   pnpm prisma migrate dev --create-only --name init
--   cat prisma/restricciones.sql >> prisma/migrations/<timestamp>_init/migration.sql
--   pnpm prisma migrate dev
-- ─────────────────────────────────────────────────────────────────────────────

-- RN-01: la apertura siempre entre 0 y 100
ALTER TABLE compuertas
  ADD CONSTRAINT chk_compuerta_apertura CHECK (apertura_pct BETWEEN 0 AND 100);
ALTER TABLE maniobras_compuertas
  ADD CONSTRAINT chk_maniobra_apertura_obj CHECK (apertura_objetivo_pct BETWEEN 0 AND 100),
  ADD CONSTRAINT chk_maniobra_apertura_ant CHECK (apertura_anterior_pct BETWEEN 0 AND 100);

-- RN-06: segregación también en la base de datos (defensa en profundidad)
ALTER TABLE maniobras_compuertas
  ADD CONSTRAINT chk_segregacion CHECK (autorizada_por IS NULL OR autorizada_por <> solicitada_por);

-- RN-03: como máximo UNA maniobra activa por compuerta (índice único parcial)
CREATE UNIQUE INDEX uq_maniobra_activa_por_compuerta
  ON maniobras_compuertas (compuerta_id)
  WHERE estado IN ('SOLICITADA', 'SIMULADA', 'AUTORIZADA', 'EN_EJECUCION', 'REQUIERE_MANUAL');

-- Embalse: coherencia de cotas
ALTER TABLE embalses
  ADD CONSTRAINT chk_cotas CHECK (nivel_min_operacion_m < cota_critica_m AND cota_critica_m <= cota_coronacion_m);

-- Umbral: mínimo < máximo
ALTER TABLE umbrales_alerta
  ADD CONSTRAINT chk_umbral_rango CHECK (valor_min_m < valor_max_m);

-- Sensor: rango físico válido
ALTER TABLE sensores_nivel
  ADD CONSTRAINT chk_sensor_rango CHECK (rango_min < rango_max AND salto_maximo > 0);

-- Alerta: entregados ≤ enviados
ALTER TABLE alertas_evacuacion
  ADD CONSTRAINT chk_entregas CHECK (entregados >= 0 AND entregados <= enviados);

-- Suscripción: radio razonable
ALTER TABLE ciudadanos_suscritos
  ADD CONSTRAINT chk_radio CHECK (radio_m BETWEEN 100 AND 50000);

-- Índices espaciales
CREATE INDEX idx_zonas_geom ON zonas_riesgo USING GIST (geom);
CREATE INDEX idx_suscritos_ubicacion ON ciudadanos_suscritos USING GIST (ubicacion);
CREATE INDEX idx_reportes_ubicacion ON reportes_ciudadanos USING GIST (ubicacion);

-- RF-10: audit_logs es SOLO INSERCIÓN. Bloquea UPDATE y DELETE incluso desde la aplicación.
CREATE OR REPLACE FUNCTION audit_logs_inmutable() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs es de solo inserción (RF-10)';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_audit_logs_no_update
  BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION audit_logs_inmutable();
