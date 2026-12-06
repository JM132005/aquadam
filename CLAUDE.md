# AquaDam Control — instrucciones para Claude Code

Proyecto final universitario de software de misión crítica: monitoreo de represas, compuertas y alerta temprana.
Idioma del proyecto: **español** (código de dominio, mensajes, commits, documentación).
Principio del curso: «lo que no tiene evidencia, no existe». Todo cambio debe quedar trazado a un requisito.

## Estructura (monorepo pnpm + Turborepo, Windows / PowerShell)

- `apps/api` — NestJS 11, arquitectura **hexagonal**. Cada módulo: `domain/` (TS puro), `application/ports/{in,out}.ts` + `use-cases/`, `infrastructure/{in,out}/`, `<modulo>.module.ts` (cableado).
- `apps/web` — Angular 20 (standalone, signals, zoneless). `core/ports.ts` = puertos; `infrastructure/http` y `infrastructure/mock` = adaptadores. El modo demo (`mock`) ejecuta el dominio y los casos de uso REALES de la API (alias `@dominio/*`, `@kernel/*`).
- `apps/simulator` — Node sin dependencias: sensores + actuador con fallos (HMAC).
- `packages/contracts` — enums, permisos, catálogo de errores, esquemas Zod, DTOs. Compilar tras cambiarlo: `pnpm --filter @aquadam/contracts build`.
- `apps/api/database/*.sql` — creación de la BD (PostgreSQL + PostGIS). La BD NO se crea con `prisma migrate`; solo `prisma generate`.
- `docs/` — expediente por fases. `docs/01-requisitos/catalogo-requisitos.md` es la fuente de IDs.

## Reglas que no se rompen

1. `domain/` no importa nada externo; `application/` no importa infraestructura ni frameworks (`pnpm arch:check`).
2. Un módulo solo usa de otro su `application/ports/in.ts`.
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

## Comandos (desde la raíz)

| Qué | Comando |
|---|---|
| Web demo (sin BD) | `pnpm --filter @aquadam/web dev` |
| Web contra API | `pnpm --filter @aquadam/web dev:api` |
| API | `cd apps/api; pnpm dev` |
| Simulador | `pnpm --filter @aquadam/simulator start` |
| Pruebas dominio (71) | `pnpm test:domain` |
| Pruebas simulador | `pnpm --filter @aquadam/simulator test` |
| Pruebas web | `pnpm --filter @aquadam/web test:ci` |
| E2E (Chromium, Firefox, móvil) | `pnpm test:e2e` (solo una: `pnpm test:e2e -- maniobra`) |
| Arquitectura | `pnpm arch:check` |
| Matriz de trazabilidad | `pnpm trace:matrix` |

Después de cualquier cambio: ejecutar las pruebas afectadas y mostrar el resultado. No dar algo por terminado sin evidencia.

## Estado actual

- Verificado en Windows: pruebas de dominio, simulador y unitarias web en verde; e2e 19/25.
- Pendiente inmediato: las 3 pruebas e2e de `maniobra.spec.ts` fallaban porque `aria-label="Navegación principal"` estaba en el `<aside>` y no en el `<nav>` de `apps/web/src/app/layout/shell.component.ts` (moverlo al `<nav>`).
- Limpiar avisos NG8113/NG8107 del compilador de Angular.
- Luego: cerrar fase web (`git tag v0.1.0`) y empezar la app móvil (decidir Ionic+Angular o Expo).
