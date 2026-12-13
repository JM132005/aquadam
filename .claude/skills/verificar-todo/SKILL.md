---
name: verificar-todo
description: Corre todas las verificaciones de AquaDam (dominio, simulador, web, móvil, arquitectura, compilación de la API, matriz de trazabilidad y e2e web y móvil) y muestra SOLO la tabla de resumen y los fallos. Úsala antes de integrar en develop, cuando el usuario pida "verificar todo" o "correr las pruebas", o tras un cambio amplio.
---

# Verificar todo (salida mínima)

## Ejecutar
- Todo: `pnpm verificar` (unos 3–5 min; las e2e levantan la web en :4200 y la app móvil en :8100 si no están corriendo).
- Sin e2e: `pnpm verificar:rapido` (~1 min).
- Solo algunas suites: `node scripts/verificar-todo.mjs dominio arquitectura` (ids: `dominio`, `simulador`, `web`, `movil`, `arquitectura`, `api`, `trazabilidad`, `e2e`, `e2e-movil`).

Correr en primer plano con timeout de 10 min (`pnpm verificar`) o en segundo plano si se va a hacer otra cosa.

## Leer el resultado
- La salida ya viene resumida: una línea por suite (✔/✘, resumen, segundos) y, si falla, las últimas 30 líneas útiles de esa suite.
- La salida completa de cada suite queda en `reports/verificar/<suite>.log` (ignorada por Git). Leer de ahí solo lo necesario, con `grep` o rangos de líneas, nunca el archivo entero.

## Informar al usuario
Mostrar la tabla tal cual y, por cada fallo, la causa en una o dos líneas. No pegar salidas largas.
Valores de referencia (2026-12-12): dominio 71, simulador 3, web 9, móvil 14, 4 árboles sin violaciones, e2e web 25, e2e móvil 4, 10 huecos en la matriz.
Si un número baja sin que se hayan retirado pruebas a propósito, es un fallo aunque la suite salga en verde.

## Si algo falla
- E2E con `ERR_CONNECTION_REFUSED` o timeout al arrancar: puerto ocupado o servidor lento; reintentar la suite sola (`node scripts/verificar-todo.mjs e2e`).
- `arch:check`: el log nombra la regla violada; ver `.dependency-cruiser.cjs`.
- No marcar la tarea como terminada con suites en rojo.
