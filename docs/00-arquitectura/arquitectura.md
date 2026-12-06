# Arquitectura — AquaDam Control

Elemento de configuración: **CI-ARQ-01**

## 1. Vista de contenedores

```mermaid
flowchart LR
  subgraph Clientes
    WEB[Web Angular<br/>consola + portal público]
    MOV[App móvil Expo<br/>fase 2]
  end
  subgraph Backend
    API[API NestJS<br/>hexagonal]
    WS[(WebSocket<br/>/tiempo-real)]
  end
  DB[(PostgreSQL 16<br/>+ PostGIS)]
  SIM[Simulador de campo<br/>sensores + actuador]
  OM[Open-Meteo<br/>pronóstico]
  PUSH[Expo Push / FCM]

  WEB -- REST JSON + JWT --> API
  MOV -- REST JSON + JWT --> API
  API -- eventos --> WS --> WEB
  API -- Prisma --> DB
  SIM -- lecturas firmadas HMAC --> API
  API -- órdenes firmadas HMAC --> SIM
  SIM -- ACK firmado HMAC --> API
  API -- HTTPS, timeout + circuit breaker --> OM
  API -- push --> PUSH
```

## 2. Hexágono por módulo (backend)

```
modules/<contexto>/
  domain/                 TypeScript puro: agregados, value objects, políticas (RN-xx), eventos
  application/
    ports/in.ts           API pública del módulo (lo único que otros módulos pueden usar)
    ports/out.ts          lo que el módulo necesita (repositorios, actuador, otros módulos)
    use-cases/            casos de uso: permisos finos + transacción + auditoría + eventos
  infrastructure/
    in/                   adaptadores de entrada: HTTP, jobs, ACK de dispositivos
    out/                  adaptadores de salida: Prisma, HMAC, Open-Meteo, push, otros módulos
  <contexto>.module.ts    cableado puerto → adaptador
```

Reglas verificadas en CI por `.dependency-cruiser.cjs` (RNF-10):

1. `domain/` no importa nada fuera de `domain/` y `shared-kernel/domain/`.
2. `application/` no importa infraestructura ni frameworks.
3. Un módulo solo usa de otro su `application/ports/in.ts` (o su `*.module.ts` para el cableado).
4. Sin dependencias circulares.

| Módulo | Tablas | Puertos de entrada principales |
|---|---|---|
| identity-access | usuarios, roles (mfa_tokens en LB-2) | GestionSesion, GestionUsuarios |
| audit | audit_logs | AuditTrailPort (global), ConsultarAuditoria |
| hydrology | embalses, sensores_nivel, lecturas_hidrologicas, umbrales_alerta | IngestaLecturas, ConsultasHidrologia, ConsultarNivelEmbalse |
| hydraulic-simulation | — | SimularDescarga |
| risk-alerting | zonas_riesgo, ciudadanos_suscritos, alertas_evacuacion | GestionAlertas, ConsultarEstadoEvacuacion, ConsultarZonas |
| **gate-control** | compuertas, maniobras_compuertas | Solicitar/Simular/Autorizar/Ejecutar/ConfirmarEjecucion/ConfirmarAperturaManual/Cerrar/Vigilar |
| reporting | (solo lectura) | Indicadores |
| citizen-reports, field-ops, emergency | reportes_ciudadanos, inspecciones_campo, planes_contingencia | fase móvil |

## 3. Proceso crítico: máquina de estados de la maniobra

```mermaid
stateDiagram-v2
  [*] --> SOLICITADA: solicitar [RN-01, RN-02, RN-03, RN-04, RN-13]
  SOLICITADA --> SIMULADA: simular
  SIMULADA --> SIMULADA: re-simular
  SIMULADA --> AUTORIZADA: autorizar [RN-02, RN-05, RN-06]
  AUTORIZADA --> EN_EJECUCION: ejecutar [RN-02, RN-13]
  EN_EJECUCION --> EJECUTADA: ACK correcto
  EN_EJECUCION --> REQUIERE_MANUAL: sin ACK 30 s / fallo / desvío [RN-14]
  REQUIERE_MANUAL --> CONFIRMADA_MANUAL: operador en campo
  SOLICITADA --> RECHAZADA
  SIMULADA --> RECHAZADA: [RN-06]
  SOLICITADA --> CANCELADA
  SIMULADA --> CANCELADA
  AUTORIZADA --> CANCELADA
  EJECUTADA --> [*]
  CONFIRMADA_MANUAL --> [*]
  RECHAZADA --> [*]
  CANCELADA --> [*]
```

La tabla `TRANSICIONES` de `gate-control/domain/model/maniobra-estado.ts` es la especificación ejecutable;
`maniobra-estado.test.ts` la congela y verifica alcanzabilidad y ausencia de bloqueos. El modelo formal
(Fase 5) debe declarar exactamente los mismos estados y transiciones.

**Por qué RN-02 se verifica tres veces** (solicitar, autorizar, ejecutar): el estado de la evacuación puede
cambiar entre pasos. Verificar solo al solicitar dejaría una ventana en la que una alerta cancelada no impediría
abrir la compuerta (TOCTOU). Pruebas: TC-023, TC-031, TC-112.

## 4. Web (Angular)

```
src/app/
  core/            puertos (ports.ts), sesión, guards, interceptores, errores, traza (appReq)
  application/     ConsolaStore: estado compartido y alarmas derivadas
  infrastructure/
    http/          adaptadores contra la API + WebSocket
    mock/          repositorios en memoria + casos de uso REALES del backend (modo demo)
    providers.ts   única elección de adaptadores
  shared/ui/       panel, estado, KPI, tendencia, sinóptico de presa, tabla, mapa, diálogo
  features/        una carpeta por pantalla
  layout/          marco de consola con barra de alarmas
```

Principios de interfaz (ISA-101, HMI de alto rendimiento): fondo gris, color solo para lo anormal,
estado siempre con forma + texto, números tabulares, barra de alarmas siempre visible.
Las acciones de una maniobra se habilitan con `accionesPermitidas` que envía la API: la interfaz no decide reglas.

## 5. Decisiones registradas

| ID | Decisión | Motivo | Alternativa descartada |
|---|---|---|---|
| ADR-01 | Sesión sin tabla propia: hash del refresh token y `token_version` en `usuarios` | Mantener las 16 tablas pedidas | Tabla 17 `sesiones` |
| ADR-02 | MFA fuera de LB-1 | Es el cambio de emergencia obligatorio (RFC-001) | Implementarlo desde el inicio |
| ADR-03 | Simulación guardada en la propia maniobra | RN-05 sin tabla extra | Tabla `simulaciones` |
| ADR-04 | Evacuación sin zonas registradas = NO confirmada | A prueba de fallos | Verdad vacía |
| ADR-05 | Sin datos válidos de nivel → semáforo AMARILLO | La falta de información nunca se muestra como normal | VERDE o último valor |
| ADR-06 | Modo demo con el dominio real | Pruebas e2e reproducibles sin infraestructura y sin duplicar reglas | Mock de respuestas HTTP fijas |
| ADR-07 | `/health/ready` responde **200 con `estado: DEGRADADO`** si la base funciona pero el actuador no; responde 503 solo si cae la base. El monitor de disponibilidad lee `estado` y `dependencias`, no solo el código HTTP, y mide por separado la API (RNF-04) y el canal remoto al actuador (RNF-05) | Sin actuador la API sigue siendo útil: consultas, alertas, auditoría y la apertura manual (RN-14). Un 503 la sacaría de servicio justo cuando el operador la necesita y mezclaría la disponibilidad de la API con la del canal remoto | 503 ante cualquier dependencia caída; medir la disponibilidad solo con el código HTTP |

ADR-07 en el código: `apps/api/src/platform/health/health.controller.ts`. Comprobado en la prueba del sistema completo (`docs/evidencias/sistema-completo/v0.1.0.md`, verificación 10): con el actuador caído respondió 200 `DEGRADADO` / `actuador: FALLA` y volvió a `OK` al restablecerlo. El monitor de disponibilidad todavía no está implementado.
