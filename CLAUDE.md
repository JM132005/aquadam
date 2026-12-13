# AquaDam Control — instrucciones para Claude Code

Proyecto final universitario de software de misión crítica: monitoreo de represas, compuertas y alerta temprana.
Idioma del proyecto: **español** (código de dominio, mensajes, commits, documentación).
Principio del curso: «lo que no tiene evidencia, no existe». Todo cambio debe quedar trazado a un requisito.

## Estructura (monorepo pnpm + Turborepo, Windows / PowerShell)

- `apps/api` — NestJS 11, arquitectura **hexagonal**. Cada módulo: `domain/` (TS puro), `application/ports/{in,out}.ts` + `use-cases/`, `infrastructure/{in,out}/`, `<modulo>.module.ts` (cableado).
- `packages/consola` — `@aquadam/consola` (ADR-09): TODA la consola Angular (core, application, infrastructure http/mock/providers, shared, features, rutas, estilos y tema noche), sin Ionic. `core/ports.ts` = puertos; `infrastructure/http` y `infrastructure/mock` = adaptadores. El modo demo (`mock`) ejecuta el dominio y los casos de uso REALES de la API (alias `@dominio/*`, `@kernel/*`). No lee ningún `environment`: cada app le pasa `proveerConsola(environment)` (token `CONFIG_CONSOLA`). Código fuente: lo compila cada app (no tiene build propio); sus pruebas corren con las de la web.
- `apps/web` — Angular 20 (standalone, signals, zoneless). **Marco delgado**: `app.config.ts`, `app.routes.ts` (monta `rutasPublicas` y `rutasConsola`) y `layout/` de escritorio. Solo importa la API pública `@aquadam/consola`.
- `apps/mobile` — Ionic 8 + Angular standalone + Capacitor 8 (ADR-08, `docs/10-movil/plan-app-movil.md`). **Marco Ionic** que monta TODA la consola de `@aquadam/consola` (ADR-09): `layout/shell-movil` (ion-menu con `MENU_CONSOLA` filtrado por permisos, barra de alarmas en ion-header, vistas en ion-content) y `layout/marco-publico` (portal y acceso). Propio del teléfono: `core/dispositivo.ports.ts` (GPS, cámara, push, almacenamiento seguro, red) con adaptadores `infrastructure/mock` (y `capacitor/` en M4), `core/cola-sin-conexion.ts` y `infrastructure/http/auth-movil.adapter.ts` (refresh en el almacén seguro, `X-Cliente: movil`). Usa Zone.js (lo exige @ionic/angular 8). Reglas propias en `.dependency-cruiser.cjs` (`movil-*`). El diseño < 600 px (1 columna, tablas con scroll, diálogos a pantalla completa) vive en la biblioteca. `android/` = proyecto Capacitor (`ec.aquadam.control`, minSdk 29, Gradle 9.2.1 por el JDK 25); el APK se compila en modo demo (configuración `demo`) hasta que la API tenga A1 (M2).
- `apps/simulator` — Node sin dependencias: sensores + actuador con fallos (HMAC).
- `packages/contracts` — enums, permisos, catálogo de errores, esquemas Zod, DTOs. Compilar tras cambiarlo: `pnpm --filter @aquadam/contracts build`.
- `apps/api/database/*.sql` — creación de la BD (PostgreSQL + PostGIS). La BD NO se crea con `prisma migrate`; solo `prisma generate`.
- `docs/` — expediente por fases. `docs/01-requisitos/catalogo-requisitos.md` es la fuente de IDs.

## Reglas que no se rompen

1. `domain/` no importa nada externo; `application/` no importa infraestructura ni frameworks (`pnpm arch:check`).
2. Un módulo solo usa de otro su `application/ports/in.ts`. Las apps solo usan la consola por `@aquadam/consola` (su `index.ts`); una pantalla nueva va en `packages/consola`, no en una app.
3. Las reglas de negocio (RN-xx) viven en el dominio; la web nunca las replica: muestra `accionesPermitidas` y los errores del catálogo.
4. Todo código de error nuevo se agrega a `packages/contracts/src/errores.ts` (hay un test que lo verifica).
5. Nunca secretos en el repo; `.env` está en `.gitignore`.
6. MFA (tabla `mfa_tokens`) NO se implementa todavía: es el RFC-001 posterior a la línea base LB-1.
7. La apertura de emergencia al 80 % (REQ-C02) tampoco: es el incidente obligatorio posterior a LB-1.

## Convenciones de trazabilidad

- Tests: el nombre empieza con `[TC-nnn][ID-REQ]`, p. ej. `[TC-110][RN-02][REQ-C01] …`.
- Código: comentario `@req RN-02` en la función que implementa la regla.
- UI: `appReq="RF-06 RN-02"` o `data-req` en el panel.
- Commits: `tipo(módulo): descripción [ID]` (Conventional Commits en español).
- Ramas: `feature/RF-xx-…`, `hotfix/RFC-xxx-…`. Tags `vX.Y.Z` = líneas base.

## Ramas (flujo de trabajo)

- **Nunca** commit directo en `main` ni en `develop`.
- Una rama `feature/<ID>-<tema>` por tarea (p. ej. `feature/RF-06-maniobra`), creada desde `develop`.
- Commits pequeños y separados por tema, con el formato de commits de arriba.
- Al terminar: merge a `develop` con `git merge --no-ff` y borrar la rama `feature/…`.
- **Solo el responsable del proyecto** hace merge a `main` y crea los tags `vX.Y.Z`. Claude Code no toca `main` ni crea tags.

## Comandos (desde la raíz)

| Qué | Comando |
|---|---|
| Web demo (sin BD) | `pnpm --filter @aquadam/web dev` |
| Web contra API | `pnpm --filter @aquadam/web dev:api` |
| API | `cd apps/api; pnpm dev` |
| Compilar API (incluye `prisma generate`) | `pnpm --filter @aquadam/api build` |
| Simulador | `pnpm --filter @aquadam/simulator start` |
| App móvil demo (sin BD, http://localhost:8100) | `pnpm mobile:dev` |
| APK de depuración (modo demo) | `pnpm mobile:apk:debug` → `apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk` |
| Pruebas app móvil | `pnpm mobile:test` |
| E2E app móvil (Pixel 7 contra `ionic serve`) | `pnpm test:e2e:movil` (evidencia de una versión: `E2E_VERSION=vX.Y.Z`) |
| Pruebas dominio (71) | `pnpm test:domain` |
| Pruebas simulador | `pnpm --filter @aquadam/simulator test` |
| Pruebas web | `pnpm --filter @aquadam/web test:ci` |
| E2E (Chromium, Firefox, móvil) | `pnpm test:e2e` (solo un archivo: `pnpm test:e2e maniobra`, sin `--`) |
| Arquitectura (API, consola, web y app móvil) | `pnpm arch:check` |
| Matriz de trazabilidad | `pnpm trace:matrix` |

Después de cualquier cambio: ejecutar las pruebas afectadas y mostrar el resultado. No dar algo por terminado sin evidencia.

## Estado actual

Verificado en Windows el 2026-12-06 (consola compartida y app móvil M1: ramas `feature/RNF-09-consola-compartida` y `feature/RNF-09-movil-m1`, integradas en `develop`):

| Verificación | Resultado |
|---|---|
| E2E (`pnpm test:e2e`) | 25/25 (Chromium, Firefox, móvil) |
| Dominio (`pnpm test:domain`) | 71/71 |
| Web unitarias (`pnpm --filter @aquadam/web test:ci`) | 9/9 |
| Simulador (`pnpm --filter @aquadam/simulator test`) | 3/3 |
| App móvil unitarias (`pnpm mobile:test`) | 14/14 |
| E2E app móvil (`pnpm test:e2e:movil`, Pixel 7) | 4/4 · `docs/evidencias/e2e-movil/v0.2.0/` |
| APK debug 0.2.0 (`pnpm mobile:apk:debug`) | compila; SHA-256 en `docs/evidencias/apk/v0.2.0/` |
| Arquitectura (`pnpm arch:check`) | sin violaciones en los 4 árboles (API 114, consola 97, web 13, móvil 26 módulos) |
| Compilación API (`pnpm --filter @aquadam/api build`) | compila sin errores |
| Compilación web y móvil (`ng build`) | sin avisos NG8113/NG8107 |
| **Sistema completo** con PostgreSQL 18.6 + PostGIS 3.7 real, API y simulador, sin mocks | 10/10 verificaciones · `docs/evidencias/sistema-completo/v0.1.0.md` |

La prueba del sistema completo cubre: `/health/ready` OK; ingesta de lecturas; RC-CA2 al 15 % con dos ingenieros → `EJECUTADA` con cadena completa en `audit_logs` y `integra: true`; RN-02 → `APERTURA_EXCEDE_LIMITE_SIN_EVACUACION`; RN-06 → `SEGREGACION_FUNCIONES`; actuador caído → `REQUIERE_MANUAL`.

Pendientes que dejó la prueba del sistema completo:
- **Aviso al operador en tiempo real** (RF-13, RN-14): el evento `AperturaManualRequerida` se publica y `realtime.gateway.ts` lo reenvía por socket, pero no se verificó con un cliente. Se verifica en la fase móvil.
- **Monitor de disponibilidad** (RNF-04, RNF-05): no está implementado. Debe consultar `/health/ready` cada 30 s, leer `estado` y `dependencias` (no solo el código HTTP) y medir por separado la API y el canal remoto (ADR-07 en `docs/00-arquitectura/arquitectura.md`).

Notas:
- El modo demo guarda su estado solo en memoria: en e2e, `entrar()` no recarga la página si ya está en `/acceso`.
- En selecciones por defecto usar `lista.at(0) ?? null`, no `lista[0] ?? null` (el tipo de `[0]` oculta el `null` y provoca NG8107).
- Base real: `01_estructura.sql` y `02_datos_referencia.sql` los ejecuta `postgres` (activan PostGIS); la API se conecta como `aquadam`, sin privilegios de superusuario. Pasos y problemas frecuentes en `docs/GUIA-INSTALACION.md`.
- Para pruebas reproducibles contra la base real, arrancar el simulador con `PROB_SIN_ACK=0` y `PROB_DESVIO=0`, e inyectar los fallos a propósito con `POST :4100/caos`.

Siguiente: incremento M2 del plan móvil (API A1–A4: refresh en el cuerpo con `X-Cliente: movil`, registro, suscripciones, FCM). El APK no se ha probado aún en un teléfono o emulador (el emulador no arrancó en el equipo de desarrollo). Merge a `main` y tags: solo el responsable.
