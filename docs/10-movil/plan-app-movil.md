# Plan de la app móvil — AquaDam Control

Elemento de configuración: **CI-MOV-00** · Estado: aprobado para iniciar · Base: `develop` después de `v0.1.0`

## 1. Decisión tecnológica (ADR-08)

| Decisión | Elegido | Motivo | Descartado |
|---|---|---|---|
| Framework | **Ionic 8 + Angular (standalone, signals) + Capacitor** | Reutiliza la arquitectura de la web (puertos/adaptadores), `@aquadam/contracts` y el conocimiento de Angular del equipo | Expo / React Native (otro framework), Flutter (otro lenguaje) |
| Plataforma declarada (RNF-09) | **Android 10+ (API 29+)** | Disponible en emulador y en teléfonos del equipo | iOS: requiere Mac y cuenta de Apple; se declara no soportado |
| Notificaciones push | **Firebase Cloud Messaging** vía `@capacitor/push-notifications` | Gratuito, nativo en Android | Expo Push (no aplica a Ionic) |
| Mapas | Leaflet + OpenStreetMap (igual que la web) | Sin API key, mismo componente conceptual | Google Maps SDK |

Las versiones exactas quedan fijadas en `pnpm-lock.yaml` al crear el proyecto.

## 2. Roles y procesos que cubre la app (14.5)

| Rol | Procesos en el móvil | Capacidades del teléfono |
|---|---|---|
| Visitante | Semáforo público, mapa de zonas y rutas | — |
| Ingeniero hidrólogo | **Toda la consola web**: tablero, embalses y sensores, compuertas y asistente de maniobra, historial, simulación, alertas, indicadores (sección 3B) | Push (alarmas) |
| Administrador | **Toda la consola web**: lo anterior según permisos + usuarios y auditoría (sección 3B) | — |
| Ciudadano | **P6 Reporte de desbordamiento con foto** · suscripción a alertas por ubicación · historial de alertas y reportes | Cámara, GPS, push |
| Operador de campo | **P3 Confirmación de apertura manual** · **P7 Inspección de sensores** · lista de tareas pendientes | GPS (geocerca), cámara, push, almacenamiento seguro, cola sin conexión |

Requisito 14.5 "al menos dos procesos relevantes": se cubren tres (P3, P6, P7).

### Justificación de cada capacidad móvil (14.5)

| Capacidad | Para qué | Requisito |
|---|---|---|
| GPS | Suscribirse a alertas según la ubicación del ciudadano; verificar que el operador está en la presa al confirmar | RF-13, RN-15 |
| Cámara | Evidencia física: foto del desbordamiento y de la compuerta abierta | RF-04, RN-18 |
| Push (FCM) | Alertas de evacuación al ciudadano; aviso al operador cuando una maniobra requiere apertura manual | RF-13, RNF-12 |
| Almacenamiento seguro (Keystore) | Guardar el refresh token; un teléfono no tiene cookie httpOnly | RF-01, RNF-02 |
| Almacenamiento local + cola | Registrar inspecciones sin cobertura en la presa y sincronizar después | 14.5 conectividad |
| Biometría | **Reservada para RFC-001 (MFA)** en LB-2: segundo factor en el móvil | RFC-001 |

## 3. Arquitectura del móvil (misma idea que la web)

```
apps/mobile/src/app/
  core/
    ports.ts              puertos de API: AuthPort, PublicoPort, CiudadanoPort, OperadorPort
    dispositivo.ports.ts  puertos del teléfono: UbicacionPort, CamaraPort, NotificacionesPort,
                          AlmacenSeguroPort, ConectividadPort
    sesion.store.ts       token en memoria + refresh en AlmacenSeguroPort
    cola-sin-conexion.ts  cola persistente de operaciones del operador (reintento con espera creciente)
  infrastructure/
    http/                 adaptadores contra la API (mismos contratos que la web)
    capacitor/            adaptadores reales: Geolocation, Camera, PushNotifications, SecureStorage, Network
    mock/                 adaptadores para `ionic serve` en el navegador y pruebas (GPS y cámara simulados)
    providers.ts          única elección de adaptadores
  features/
    publico/  ciudadano/{inicio,suscripcion,reportar,mis-reportes,alertas}/
    operador/{tareas,apertura-manual,inspeccion}/  acceso/
  shared/ui/              estado (forma + texto + color), tarjeta de tarea, mapa
```

Reglas (iguales que en la web):
- Las páginas solo conocen puertos. Capacitor solo aparece en `infrastructure/capacitor/`.
- Las reglas de negocio las decide la API; el móvil muestra `accionesPermitidas` y los errores del catálogo.
- Cada pantalla lleva `data-req` con sus requisitos.

## 3B. La consola web completa dentro del móvil (ADR-09)

Requisito del equipo: desde la app se debe poder acceder a **todos los paneles y vistas del sitio web**, según los permisos de cada rol.

| Opción | Evaluación |
|---|---|
| Reescribir cada pantalla en Ionic | Descartada: duplica código y reglas de presentación; dos versiones que divergen = inconsistencia crítica en la auditoría |
| Abrir la web dentro de un WebView / navegador | Descartada: sesión duplicada, sin integración con push ni almacenamiento seguro, no es "una" aplicación |
| **Biblioteca Angular compartida** | **Elegida**: web y móvil importan el mismo código; un cambio se ve en ambos y se prueba una vez |

### Cómo se hace

1. Se extrae de `apps/web/src/app` una biblioteca **`packages/consola`** (Angular, sin dependencias de Ionic):
   `core/` (puertos, sesión, guards, errores, traza), `application/` (ConsolaStore), `infrastructure/` (http, mock, providers),
   `shared/` (panel, estado, KPI, tendencia, sinóptico, tabla, mapa, diálogo, formato) y `features/` (todas las páginas).
2. `apps/web` queda como un **marco delgado**: rutas + layout de escritorio, importando las páginas desde `@aquadam/consola`.
   Prueba de que el cambio no rompió nada: **las 25 pruebas e2e y las 9 unitarias deben seguir en verde sin modificarse** (regresión).
3. `apps/mobile` agrega su propio **marco Ionic**: `ion-menu` lateral filtrado por permisos (igual que la web), barra de alarmas en `ion-header`,
   y las mismas páginas de `@aquadam/consola` dentro de `ion-content`.
4. Lo que cambia entre web y móvil se resuelve con **adaptadores**, no con copias:
   - `AuthPort`: en la web, refresh en cookie httpOnly; en el móvil, refresh en el cuerpo + Keystore (A1).
   - `TiempoRealPort`: el mismo socket; en el móvil, además, push cuando la app está en segundo plano.
5. Adaptación a pantalla pequeña (dentro de la biblioteca, sirve también a la web en el celular, RNF-08):
   rejillas de 12 columnas → 1 columna bajo 600 px; tablas con desplazamiento horizontal o vista de tarjetas;
   sinóptico y gráficos ya son escalables; diálogos a pantalla completa en móvil.

### Riesgo asociado

Operar compuertas desde un teléfono amplía la superficie de ataque (robo del teléfono con sesión abierta).
Controles: mismas reglas en la API (RN-02, RN-06), confirmación explícita antes de ejecutar, sesión corta y refresh en Keystore.
Control adicional planificado: **MFA con biometría para operaciones críticas (RFC-001, LB-2)** — este riesgo es parte de la justificación del RFC.

## 4. Cambios en la API (por módulo)

| # | Módulo | Endpoint | Permiso | Requisitos |
|---|---|---|---|---|
| A1 | identity-access | `POST /auth/login` y `/auth/refresh` con cabecera `X-Cliente: movil` → el refresh token va en el **cuerpo** (no en cookie) | público | RF-01 |
| A2 | identity-access | `POST /auth/registro` (solo rol CIUDADANO, límite de tasa) | público | RF-03 |
| A3 | risk-alerting | `POST/GET/DELETE /suscripciones` (lat, lon, radio, pushToken) | SUSCRIPCION_GESTIONAR | RF-13, RNF-02 |
| A4 | risk-alerting | Adaptador `FcmPushNotifier` (Firebase Admin, HTTP v1) junto al `FakePushNotifier` | — | RF-13, RF-14 |
| A5 | gate-control | `GET /maniobras/pendientes-campo` (estado REQUIERE_MANUAL) | MANIOBRA_CONFIRMAR_MANUAL | RF-06, RNF-12 |
| A6 | gate-control | `confirmar-manual` exige foto y valida **geocerca** (RN-15) y registra una `inspecciones_campo` con `maniobra_id` | MANIOBRA_CONFIRMAR_MANUAL | RN-15, RN-18 |
| A7 | gate-control / risk-alerting | Suscriptor del evento `AperturaManualRequerida` → push a operadores | — | RNF-12 (pendiente de LB-0) |
| A8 | citizen-reports (nuevo) | `POST /reportes` (multipart), `GET /reportes/mios`; web: `GET /reportes`, `POST /reportes/:id/validar` y `/descartar` | REPORTE_CIUDADANO_CREAR / _VALIDAR | RF-04 (P6), RN-16, RN-17 |
| A9 | field-ops (nuevo) | `GET /inspecciones/mias`, `POST /inspecciones/:id/ejecutar` (multipart); web: `POST /inspecciones` (programar) | INSPECCION_EJECUTAR / _PROGRAMAR | RF-04 (P7), RN-15 |
| A10 | platform | Almacenamiento de fotos: carpeta `UPLOAD_DIR`, nombre aleatorio, descarga solo autenticada | — | RNF-01, RNF-02 |

En la web se agregan dos pantallas: **bandeja de reportes ciudadanos** (validar o descartar) y **programación de inspecciones**.

## 5. Reglas de negocio nuevas (agregar al catálogo)

| ID | Regla | Dónde |
|---|---|---|
| RN-15 | El operador solo puede confirmar una apertura manual o ejecutar una inspección a **≤ 500 m** de la presa (GPS del teléfono, precisión ≤ 100 m) | dominio field-ops / gate-control |
| RN-16 | Fotos: solo JPEG o PNG, ≤ 5 MB; se eliminan los metadatos EXIF antes de guardar (la ubicación se guarda aparte, en su columna) | adaptador de almacenamiento + validación |
| RN-17 | Un ciudadano puede enviar como máximo **5 reportes por hora** | dominio citizen-reports |
| RN-18 | La confirmación de apertura manual exige una foto de la compuerta | dominio gate-control |

## 6. Incrementos (una rama `feature/*` por incremento)

| Incremento | Contenido | Hecho cuando |
|---|---|---|
| **M0** | Extraer `packages/consola` de la web (sección 3B, pasos 1 y 2). **Sin cambios de comportamiento** | Web idéntica: e2e 25/25 y unitarias 9/9 sin tocar las pruebas; `arch:check` sin violaciones |
| **M1** | `apps/mobile` con Ionic + Capacitor: marco Ionic (menú, barra de alarmas), acceso, portal público y **toda la consola** desde `@aquadam/consola`; adaptadores de dispositivo mock; diseño adaptado a pantalla pequeña | En `ionic serve` (modo mock, viewport Pixel 7) un ingeniero recorre todas las vistas y completa una maniobra; las e2e de consola pasan también en vista móvil |
| **M2** | API: A1, A2, A3, A4. Móvil: registro, login con almacenamiento seguro, suscripción por GPS, recepción de push | Un ciudadano se registra, se suscribe y recibe una alerta emitida desde la web |
| **M3** | API: A8, A10. Web: bandeja de reportes. Móvil: reportar con cámara + GPS, mis reportes | Reporte con foto llega a la web y el ingeniero lo valida |
| **M4** | API: A5, A6, A9. Web: programar inspecciones. Móvil: tareas del operador, apertura manual, inspección, cola sin conexión | El flujo de fallo del actuador (TC-912) se cierra en el teléfono |
| **M5** | API: A7. Pruebas en dispositivo, evidencias, documentación | El operador recibe el push al pasar una maniobra a REQUIERE_MANUAL |

Después de M5 y de los pendientes de la web (pruebas de carga k6, usabilidad, ZAP, integración con BD, planes de contingencia) se cierra **LB-1 = `v1.0.0`**.

## 7. Pruebas del móvil (14.7)

| Tipo | Cómo | Evidencia |
|---|---|---|
| Unitarias | Jasmine/Karma (como la web): sesión, cola sin conexión, adaptadores mock | `apps/mobile/coverage` |
| Regresión de la consola | Las 25 e2e de la web, sin cambios, tras extraer `packages/consola` (M0) | `docs/evidencias/e2e/<versión>/` |
| Consola en el móvil | Las e2e de consola ejecutadas contra `ionic serve` en viewport Pixel 7 | `docs/evidencias/e2e-movil/<versión>/` |
| Dominio nuevo | `node:test` en `apps/api` (RN-15 a RN-18) | `junit-dominio.xml` |
| E2E en navegador | Playwright contra `ionic serve` en modo mock, viewport Pixel 7 | `docs/evidencias/e2e-movil/<versión>/` |
| En dispositivo | Emulador Android (API 29 y API 34) + un teléfono real: protocolo manual con capturas | `docs/evidencias/dispositivo/<versión>/` |
| Conectividad | Modo avión durante una inspección → la cola guarda → al volver la red, sincroniza sin duplicar (clave de idempotencia) | capturas + registro de la API |
| Compatibilidad | Matriz de versiones Android probadas | tabla en el informe |

## 8. Riesgos del móvil (agregar a la matriz de seguridad)

| Riesgo | Control |
|---|---|
| Robo del teléfono con sesión abierta | Refresh token en Keystore; cierre remoto de sesión (token_version); MFA con biometría en RFC-001 |
| GPS falsificado por el operador | Precisión mínima + verificación de "ubicación simulada" en Android; riesgo residual documentado |
| Fotos con datos personales | Eliminación de EXIF (RN-16); acceso solo autenticado |
| Spam de reportes | RN-17 + límite de tasa por IP |
| Sin cobertura en la presa | Cola sin conexión con idempotencia |
