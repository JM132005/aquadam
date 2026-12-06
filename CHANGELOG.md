# Changelog

Formato: [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) · Versionado semántico.
Cada versión `vX.0.0` que cierra una línea base se marca con **[LB-N]**.

## [Unreleased]

### Added
- Incremento 0: monorepo (pnpm + Turborepo), CI con escaneo de secretos, chequeo de arquitectura y matriz de trazabilidad.
- `@aquadam/contracts`: enums, permisos, catálogo de errores y esquemas Zod compartidos (RF-08).
- API hexagonal: shared-kernel, platform, Prisma con 15 tablas (LB-1 sin `mfa_tokens`).
- Módulos `gate-control` (RF-06, RN-01…RN-06, RN-08, RN-13, RN-14), `audit` (RF-10), `identity-access` (RF-01…RF-03),
  `hydrology` (RN-07, RN-09), `hydraulic-simulation` (P5) y `risk-alerting` (RN-10, RF-13).
- Simulador de sensores y actuador de compuertas con inyección de fallos (RNF-05, RNF-12).
- Web Angular: consola SCADA (dashboard, compuertas, maniobras, simulación, alertas, usuarios, auditoría, indicadores)
  y portal público con semáforo.
