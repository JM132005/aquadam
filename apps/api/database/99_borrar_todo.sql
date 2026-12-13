-- ⚠ Borra la base completa para empezar de cero (solo en desarrollo).
-- pgAdmin: conectado a la base "postgres" (no a "aquadam"). Cierre antes otras conexiones a aquadam.
DROP DATABASE IF EXISTS aquadam WITH (FORCE);
DROP ROLE IF EXISTS aquadam;
