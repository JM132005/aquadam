-- ════════════════════════════════════════════════════════════════════════════
-- AquaDam Control · PASO 2 de 3: estructura (LB-1: 15 tablas)          (CI-DB-01)
--
-- Dónde ejecutarlo:
--   pgAdmin → base "aquadam" (¡no "postgres"!) → Query Tool → pegar → F5
--   psql    → psql -U postgres -d aquadam -f 01_estructura.sql
--
-- Debe ejecutarlo un superusuario (postgres) porque instala PostGIS.
-- Es equivalente a prisma/schema.prisma + prisma/restricciones.sql: mismos nombres de tablas,
-- columnas y tipos, para que el cliente Prisma funcione sin migraciones.
-- La tabla 16 (mfa_tokens) NO está: entra con el RFC-001 en la línea base LB-2.
-- ════════════════════════════════════════════════════════════════════════════

BEGIN;

CREATE EXTENSION IF NOT EXISTS postgis;
-- gen_random_uuid() viene incluido en PostgreSQL 13 o superior.

-- ── Tipos enumerados ─────────────────────────────────────────────────────────
CREATE TYPE "RolCodigo"          AS ENUM ('VISITANTE', 'CIUDADANO', 'OPERADOR', 'INGENIERO', 'ADMIN');
CREATE TYPE "EstadoUsuario"      AS ENUM ('ACTIVO', 'BLOQUEADO', 'SUSPENDIDO');
CREATE TYPE "TipoSensor"         AS ENUM ('NIVEL', 'CAUDAL', 'PRECIPITACION', 'PIEZOMETRO', 'SISMICO');
CREATE TYPE "EstadoSensor"       AS ENUM ('OK', 'DEGRADADO', 'FALLA', 'MANTENIMIENTO');
CREATE TYPE "CalidadLectura"     AS ENUM ('VALIDA', 'SOSPECHOSA', 'DESCARTADA');
CREATE TYPE "NivelSemaforo"      AS ENUM ('VERDE', 'AMARILLO', 'NARANJA', 'ROJO');
CREATE TYPE "EstadoCompuerta"    AS ENUM ('OPERATIVA', 'EN_MANIOBRA', 'FUERA_SERVICIO');
CREATE TYPE "EstadoManiobra"     AS ENUM ('SOLICITADA', 'SIMULADA', 'AUTORIZADA', 'EN_EJECUCION', 'EJECUTADA',
                                          'REQUIERE_MANUAL', 'CONFIRMADA_MANUAL', 'RECHAZADA', 'CANCELADA');
CREATE TYPE "ModoManiobra"       AS ENUM ('REMOTO', 'MANUAL_RESPALDO');
CREATE TYPE "NivelRiesgoZona"    AS ENUM ('BAJO', 'MEDIO', 'ALTO');
CREATE TYPE "EstadoAlerta"       AS ENUM ('EMITIDA', 'CONFIRMADA', 'CERRADA', 'CANCELADA');
CREATE TYPE "EstadoReporte"      AS ENUM ('RECIBIDO', 'VALIDADO', 'DESCARTADO');
CREATE TYPE "EstadoPlan"         AS ENUM ('BORRADOR', 'VIGENTE', 'ACTIVADO', 'CERRADO');
CREATE TYPE "ResultadoAuditoria" AS ENUM ('OK', 'DENEGADO', 'ERROR');

-- ── 1. roles (RF-02) ─────────────────────────────────────────────────────────
CREATE TABLE roles (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo      "RolCodigo" NOT NULL UNIQUE,
  nombre      varchar(60) NOT NULL,
  descripcion varchar(300),
  permisos    jsonb NOT NULL DEFAULT '[]'
);

-- ── 2. usuarios (RF-01, RF-03, RN-11) ────────────────────────────────────────
CREATE TABLE usuarios (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre             varchar(120) NOT NULL,
  email              varchar(160) NOT NULL UNIQUE,
  telefono           varchar(20),
  password_hash      text NOT NULL,                       -- Argon2id, nunca texto plano (14.6)
  rol_id             uuid NOT NULL REFERENCES roles(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  estado             "EstadoUsuario" NOT NULL DEFAULT 'ACTIVO',
  intentos_fallidos  integer NOT NULL DEFAULT 0 CHECK (intentos_fallidos >= 0),
  bloqueado_hasta    timestamp(3),
  ultimo_acceso      timestamp(3),
  refresh_token_hash text,
  refresh_expira_en  timestamp(3),
  token_version      integer NOT NULL DEFAULT 0,
  version            integer NOT NULL DEFAULT 0,
  creado_en          timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en     timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_email_minusculas CHECK (email = lower(email))
);
CREATE INDEX usuarios_rol_id_idx ON usuarios (rol_id);

-- ── 3. embalses ──────────────────────────────────────────────────────────────
CREATE TABLE embalses (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo                varchar(20) NOT NULL UNIQUE,
  nombre                varchar(120) NOT NULL,
  rio                   varchar(120) NOT NULL,
  cota_coronacion_m     numeric(8,2) NOT NULL,
  cota_critica_m        numeric(8,2) NOT NULL,
  nivel_min_operacion_m numeric(8,2) NOT NULL,
  capacidad_hm3         numeric(10,2) NOT NULL CHECK (capacidad_hm3 > 0),
  curva_cota_volumen    jsonb NOT NULL,
  latitud               numeric(9,6) NOT NULL CHECK (latitud BETWEEN -90 AND 90),
  longitud              numeric(9,6) NOT NULL CHECK (longitud BETWEEN -180 AND 180),
  creado_en             timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_cotas CHECK (nivel_min_operacion_m < cota_critica_m AND cota_critica_m <= cota_coronacion_m)
);

-- ── 4. compuertas (RN-01, RN-13, bloqueo optimista) ──────────────────────────
CREATE TABLE compuertas (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo         varchar(20) NOT NULL UNIQUE,
  embalse_id     uuid NOT NULL REFERENCES embalses(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  tipo           varchar(40) NOT NULL,
  apertura_pct   integer NOT NULL DEFAULT 0,
  estado         "EstadoCompuerta" NOT NULL DEFAULT 'OPERATIVA',
  ancho_m        numeric(6,2) NOT NULL CHECK (ancho_m > 0),
  altura_max_m   numeric(6,2) NOT NULL CHECK (altura_max_m > 0),
  cota_umbral_m  numeric(8,2) NOT NULL,
  coef_descarga  numeric(4,3) NOT NULL DEFAULT 0.61 CHECK (coef_descarga > 0 AND coef_descarga <= 1),
  version        integer NOT NULL DEFAULT 0,
  actualizado_en timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_compuerta_apertura CHECK (apertura_pct BETWEEN 0 AND 100)          -- RN-01
);
CREATE INDEX compuertas_embalse_id_idx ON compuertas (embalse_id);

-- ── 5. sensores_nivel ────────────────────────────────────────────────────────
CREATE TABLE sensores_nivel (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo           varchar(40) NOT NULL UNIQUE,
  embalse_id       uuid NOT NULL REFERENCES embalses(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  tipo             "TipoSensor" NOT NULL,
  unidad           varchar(10) NOT NULL,
  estado           "EstadoSensor" NOT NULL DEFAULT 'OK',
  rango_min        numeric(10,3) NOT NULL,
  rango_max        numeric(10,3) NOT NULL,
  salto_maximo     numeric(10,3) NOT NULL,                -- RN-09
  ultimo_heartbeat timestamp(3),
  ultimo_valor     numeric(10,3),
  instalado_en     timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_sensor_rango CHECK (rango_min < rango_max AND salto_maximo > 0)
);
CREATE INDEX sensores_nivel_embalse_id_tipo_idx ON sensores_nivel (embalse_id, tipo);

-- ── 6. lecturas_hidrologicas (alta frecuencia) ───────────────────────────────
CREATE TABLE lecturas_hidrologicas (
  id          bigserial PRIMARY KEY,
  sensor_id   uuid NOT NULL REFERENCES sensores_nivel(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  ts          timestamp(3) NOT NULL,
  valor       numeric(10,3) NOT NULL,
  calidad     "CalidadLectura" NOT NULL DEFAULT 'VALIDA',
  recibida_en timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT lecturas_hidrologicas_sensor_id_ts_key UNIQUE (sensor_id, ts)      -- reenvíos no duplican
);
CREATE INDEX lecturas_hidrologicas_sensor_id_ts_idx ON lecturas_hidrologicas (sensor_id, ts DESC);

-- ── 7. umbrales_alerta ───────────────────────────────────────────────────────
CREATE TABLE umbrales_alerta (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  embalse_id    uuid NOT NULL REFERENCES embalses(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  nivel         "NivelSemaforo" NOT NULL,
  valor_min_m   numeric(8,2) NOT NULL,
  valor_max_m   numeric(8,2) NOT NULL,
  vigente_desde timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  vigente_hasta timestamp(3),
  CONSTRAINT chk_umbral_rango CHECK (valor_min_m < valor_max_m)
);
CREATE INDEX umbrales_alerta_embalse_id_vigente_desde_idx ON umbrales_alerta (embalse_id, vigente_desde);

-- ── 8. maniobras_compuertas (RF-06 · proceso crítico) ────────────────────────
CREATE TABLE maniobras_compuertas (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  compuerta_id          uuid NOT NULL REFERENCES compuertas(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  apertura_anterior_pct integer NOT NULL,
  apertura_objetivo_pct integer NOT NULL,
  estado                "EstadoManiobra" NOT NULL DEFAULT 'SOLICITADA',
  modo                  "ModoManiobra" NOT NULL DEFAULT 'REMOTO',
  justificacion         varchar(500) NOT NULL,
  idempotency_key       uuid NOT NULL UNIQUE,
  solicitada_por        uuid NOT NULL REFERENCES usuarios(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  autorizada_por        uuid REFERENCES usuarios(id) ON UPDATE CASCADE ON DELETE SET NULL,
  autorizada_en         timestamp(3),
  caudal_simulado_m3s   numeric(10,3),
  simulada_en           timestamp(3),
  ejecucion_iniciada_en timestamp(3),
  finalizada_en         timestamp(3),
  confirmada_manual_por uuid REFERENCES usuarios(id) ON UPDATE CASCADE ON DELETE SET NULL,
  motivo                varchar(500),
  version               integer NOT NULL DEFAULT 0,
  creada_en             timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizada_en        timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_maniobra_apertura_obj CHECK (apertura_objetivo_pct BETWEEN 0 AND 100),   -- RN-01
  CONSTRAINT chk_maniobra_apertura_ant CHECK (apertura_anterior_pct BETWEEN 0 AND 100),
  CONSTRAINT chk_segregacion CHECK (autorizada_por IS NULL OR autorizada_por <> solicitada_por)  -- RN-06
);
CREATE INDEX maniobras_compuertas_compuerta_id_estado_idx ON maniobras_compuertas (compuerta_id, estado);
CREATE INDEX maniobras_compuertas_estado_ejecucion_idx ON maniobras_compuertas (estado, ejecucion_iniciada_en);
-- RN-03: como máximo UNA maniobra activa por compuerta (índice único parcial)
CREATE UNIQUE INDEX uq_maniobra_activa_por_compuerta ON maniobras_compuertas (compuerta_id)
  WHERE estado IN ('SOLICITADA', 'SIMULADA', 'AUTORIZADA', 'EN_EJECUCION', 'REQUIERE_MANUAL');

-- ── 9. zonas_riesgo (PostGIS) ────────────────────────────────────────────────
CREATE TABLE zonas_riesgo (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre             varchar(120) NOT NULL,
  embalse_id         uuid NOT NULL REFERENCES embalses(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  nivel_riesgo       "NivelRiesgoZona" NOT NULL,
  poblacion_estimada integer NOT NULL CHECK (poblacion_estimada >= 0),
  distancia_presa_km numeric(6,2) NOT NULL CHECK (distancia_presa_km >= 0),
  cota_terreno_m     numeric(8,2) NOT NULL,
  geom               geometry(Polygon, 4326) NOT NULL,
  rutas_evacuacion   jsonb NOT NULL DEFAULT '[]'
);
CREATE INDEX idx_zonas_geom ON zonas_riesgo USING GIST (geom);

-- ── 10. ciudadanos_suscritos (RF-13 · ubicación = dato personal, RNF-02) ──────
CREATE TABLE ciudadanos_suscritos (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id uuid NOT NULL REFERENCES usuarios(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  ubicacion  geometry(Point, 4326) NOT NULL,
  radio_m    integer NOT NULL DEFAULT 2000,
  push_token text,
  activo     boolean NOT NULL DEFAULT true,
  creado_en  timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_radio CHECK (radio_m BETWEEN 100 AND 50000)
);
CREATE INDEX ciudadanos_suscritos_usuario_id_idx ON ciudadanos_suscritos (usuario_id);
CREATE INDEX idx_suscritos_ubicacion ON ciudadanos_suscritos USING GIST (ubicacion);

-- ── 11. alertas_evacuacion (RN-10) ───────────────────────────────────────────
CREATE TABLE alertas_evacuacion (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  zona_id       uuid NOT NULL REFERENCES zonas_riesgo(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  nivel         "NivelSemaforo" NOT NULL,
  mensaje       varchar(400) NOT NULL,
  estado        "EstadoAlerta" NOT NULL DEFAULT 'EMITIDA',
  emitida_por   uuid NOT NULL REFERENCES usuarios(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  emitida_en    timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  confirmada_en timestamp(3),
  cerrada_en    timestamp(3),
  enviados      integer NOT NULL DEFAULT 0,
  entregados    integer NOT NULL DEFAULT 0,
  justificacion varchar(500),
  version       integer NOT NULL DEFAULT 0,
  CONSTRAINT chk_entregas CHECK (entregados >= 0 AND entregados <= enviados)
);
CREATE INDEX alertas_evacuacion_zona_id_estado_idx ON alertas_evacuacion (zona_id, estado);

-- ── 12. reportes_ciudadanos (P6 · fase móvil) ────────────────────────────────
CREATE TABLE reportes_ciudadanos (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id   uuid NOT NULL REFERENCES usuarios(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  ubicacion    geometry(Point, 4326) NOT NULL,
  descripcion  varchar(500) NOT NULL,
  foto_url     text,
  estado       "EstadoReporte" NOT NULL DEFAULT 'RECIBIDO',
  validado_por uuid REFERENCES usuarios(id) ON UPDATE CASCADE ON DELETE SET NULL,
  creado_en    timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX reportes_ciudadanos_estado_creado_en_idx ON reportes_ciudadanos (estado, creado_en);
CREATE INDEX idx_reportes_ubicacion ON reportes_ciudadanos USING GIST (ubicacion);

-- ── 13. inspecciones_campo (P7 · fase móvil) ─────────────────────────────────
CREATE TABLE inspecciones_campo (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operador_id     uuid NOT NULL REFERENCES usuarios(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  sensor_id       uuid REFERENCES sensores_nivel(id) ON UPDATE CASCADE ON DELETE SET NULL,
  compuerta_id    uuid REFERENCES compuertas(id) ON UPDATE CASCADE ON DELETE SET NULL,
  programada_para timestamp(3) NOT NULL,
  ejecutada_en    timestamp(3),
  checklist       jsonb NOT NULL DEFAULT '[]',
  resultado       varchar(40),
  observaciones   varchar(500),
  foto_url        text,
  latitud         numeric(9,6),
  longitud        numeric(9,6),
  maniobra_id     uuid,
  CONSTRAINT chk_inspeccion_objetivo CHECK (sensor_id IS NOT NULL OR compuerta_id IS NOT NULL)
);
CREATE INDEX inspecciones_campo_operador_id_programada_para_idx ON inspecciones_campo (operador_id, programada_para);

-- ── 14. planes_contingencia (P8) ─────────────────────────────────────────────
CREATE TABLE planes_contingencia (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  embalse_id       uuid NOT NULL REFERENCES embalses(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  nombre           varchar(160) NOT NULL,
  nivel_activacion "NivelSemaforo" NOT NULL,
  acciones         jsonb NOT NULL DEFAULT '[]',
  estado           "EstadoPlan" NOT NULL DEFAULT 'BORRADOR',
  activado_por     uuid REFERENCES usuarios(id) ON UPDATE CASCADE ON DELETE SET NULL,
  activado_en      timestamp(3)
);

-- ── 15. audit_logs (RF-10 · cadena de hashes, solo inserción) ────────────────
CREATE TABLE audit_logs (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  secuencia    bigserial NOT NULL UNIQUE,
  ts           timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actor_id     uuid,
  actor_nombre varchar(120) NOT NULL,
  actor_rol    varchar(20) NOT NULL,
  accion       varchar(60) NOT NULL,
  entidad      varchar(60) NOT NULL,
  entidad_id   varchar(60),
  resultado    "ResultadoAuditoria" NOT NULL,
  detalle      jsonb NOT NULL DEFAULT '{}',
  ip           varchar(45),
  trace_id     varchar(40),
  hash_previo  char(64) NOT NULL,
  hash         char(64) NOT NULL UNIQUE
);
CREATE INDEX audit_logs_entidad_entidad_id_idx ON audit_logs (entidad, entidad_id);
CREATE INDEX audit_logs_actor_id_ts_idx ON audit_logs (actor_id, ts);
CREATE INDEX audit_logs_accion_ts_idx ON audit_logs (accion, ts);

-- La bitácora no se puede modificar ni borrar, ni siquiera desde la aplicación.
CREATE OR REPLACE FUNCTION audit_logs_inmutable() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs es de solo inserción (RF-10)';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_audit_logs_no_update
  BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION audit_logs_inmutable();

-- ── Permisos: la aplicación se conecta como "aquadam" ────────────────────────
GRANT USAGE ON SCHEMA public TO aquadam;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO aquadam;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO aquadam;
-- audit_logs: solo lectura e inserción (defensa en profundidad además del trigger)
REVOKE UPDATE, DELETE ON audit_logs FROM aquadam;

COMMIT;
