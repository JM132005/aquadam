# Inventario de elementos de configuración (borrador LB-1)

Convención de nombres: `CI-<tipo>-<nn>`. Estados: Borrador → En revisión → Aprobado (en línea base) → Obsoleto.

| ID | Elemento | Ubicación | Responsable | Depende de | Estado |
|---|---|---|---|---|---|
| CI-REQ-01 | Catálogo de requisitos | docs/01-requisitos/catalogo-requisitos.md | Líder de requisitos | — | Borrador |
| CI-ARQ-01 | Documento de arquitectura | docs/00-arquitectura/arquitectura.md | Arquitecto | CI-REQ-01 | Borrador |
| CI-CON-01 | Contratos compartidos | packages/contracts/src | Arquitecto | CI-REQ-01 | Borrador |
| CI-DB-01 | Modelo de datos | apps/api/prisma/schema.prisma | Responsable de datos | CI-REQ-01 | Borrador |
| CI-DB-02 | Restricciones de integridad | apps/api/prisma/restricciones.sql | Responsable de datos | CI-DB-01 | Borrador |
| CI-DATA-01 | Datos iniciales (seed) | apps/api/prisma/seed.ts | Responsable de datos | CI-DB-01 | Borrador |
| CI-COD-01 | Módulo gate-control (crítico) | apps/api/src/modules/gate-control | Desarrollador backend | CI-CON-01, CI-DB-01 | Borrador |
| CI-COD-02 | Módulos identity-access, audit | apps/api/src/modules/{identity-access,audit} | Desarrollador backend | CI-CON-01 | Borrador |
| CI-COD-03 | Módulos hydrology, hydraulic-simulation, risk-alerting, reporting | apps/api/src/modules | Desarrollador backend | CI-CON-01 | Borrador |
| CI-COD-04 | Plataforma y núcleo compartido | apps/api/src/{platform,shared-kernel} | Arquitecto | — | Borrador |
| CI-COD-05 | Aplicación web | apps/web | Desarrollador frontend | CI-CON-01 | Borrador |
| CI-SIM-01 | Simulador y escenario de fallos | apps/simulator/src | Responsable de confiabilidad | — | Borrador |
| CI-TST-01 | Pruebas de dominio y aplicación | apps/api/src/**/__tests__ | QA | CI-COD-01..04 | Borrador |
| CI-TST-02 | Pruebas e2e web | tests/e2e-web | QA | CI-COD-05 | Borrador |
| CI-CFG-01 | Plantilla de configuración | .env.example | Responsable SCM | — | Borrador |
| CI-CFG-02 | Ambientes | infra/compose.{dev,test,eval}.yml, infra/docker | Responsable SCM | CI-CFG-01 | Borrador |
| CI-CFG-03 | Pipeline CI | .github/workflows/ci.yml | Responsable SCM | todos | Borrador |
| CI-CFG-04 | Reglas de arquitectura | .dependency-cruiser.cjs | Arquitecto | CI-ARQ-01 | Borrador |
| CI-SCM-01 | Plantillas de requisito, RFC, defecto y PR | .github/ISSUE_TEMPLATE, PULL_REQUEST_TEMPLATE.md | Responsable SCM | — | Borrador |
| CI-SCM-02 | Registro de cambios | CHANGELOG.md | Responsable SCM | — | Borrador |
| CI-TRZ-01 | Generador de matriz de trazabilidad | scripts/trace-matrix.ts | QA | CI-REQ-01 | Borrador |

## Líneas base planificadas

| Línea base | Tag | Contenido | Criterio de aprobación |
|---|---|---|---|
| LB-0 | v0.1.0 | Estructura, contratos, núcleo crítico web | `pnpm test:domain` y `pnpm arch:check` en verde |
| **LB-1** | **v1.0.0** | Web + móvil + API completas, 15 tablas, sin MFA | Todos los requisitos críticos `TRAZADO` en la matriz; e2e en Chromium y Firefox; evidencia publicada |
| LB-1.1 | v1.1.0 | Incidente REQ-C02 (apertura de emergencia al 80 %) | Modelo formal actualizado + regresión de RN-02 |
| **LB-2** | **v2.0.0** | RFC-001: MFA en operaciones críticas, tabla 16 `mfa_tokens` | Regresión completa + disponibilidad antes/después |
