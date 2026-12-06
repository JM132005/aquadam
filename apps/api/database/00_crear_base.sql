-- ════════════════════════════════════════════════════════════════════════════
-- AquaDam Control · PASO 1 de 3: usuario y base de datos              (CI-DB-00)
--
-- Dónde ejecutarlo:
--   pgAdmin → conectado al servidor → base "postgres" → Query Tool → pegar → F5
--   psql    → psql -U postgres -f 00_crear_base.sql
--
-- ANTES de ejecutar: cambie la contraseña de la línea marcada. Use la misma en DATABASE_URL (.env).
-- ════════════════════════════════════════════════════════════════════════════

-- Usuario dueño de la base (no use "postgres" para la aplicación: mínimo privilegio, RNF-01)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'aquadam') THEN
    CREATE ROLE aquadam LOGIN PASSWORD 'CAMBIE_ESTA_CLAVE';   -- ◄── CAMBIE AQUÍ
  END IF;
END
$$;

-- CREATE DATABASE no puede ir dentro de un bloque DO ni de una transacción.
-- Si la base ya existe, esta línea da error "already exists": puede ignorarlo.
CREATE DATABASE aquadam
  OWNER aquadam
  ENCODING 'UTF8'
  TEMPLATE template0;

COMMENT ON DATABASE aquadam IS 'AquaDam Control — monitoreo de represas y alerta temprana';
