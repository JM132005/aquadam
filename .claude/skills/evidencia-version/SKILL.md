---
name: evidencia-version
description: Genera el paquete de evidencias de una versión con tag de AquaDam (vX.Y.Z) en docs/evidencias/<versión>/ — JUnit del dominio y de las e2e, salida de arch:check, matriz de trazabilidad, capturas e2e web y móvil con E2E_VERSION y hash SHA-256 del APK. Úsala cuando el usuario pida la evidencia de una versión o línea base. No crea tags.
---

# Paquete de evidencias de una versión

Principio del curso: «lo que no tiene evidencia, no existe». La evidencia debe salir del código EXACTO del tag.

## 0. Comprobar que se evalúa el código del tag
1. `git tag` debe listar la versión pedida (`vX.Y.Z`). Si no existe, parar: los tags los crea solo el responsable.
2. Si `git diff --quiet vX.Y.Z -- apps packages tests scripts` no es limpio, la carpeta de trabajo no es la del tag. Usar un worktree:
   `git worktree add ../aquadam-vX.Y.Z vX.Y.Z` → `pnpm install` allí → generar desde esa carpeta → copiar el paquete a `docs/evidencias/vX.Y.Z/` de una rama `feature/` → `git worktree remove ../aquadam-vX.Y.Z`.
3. Si ya existe `docs/evidencias/vX.Y.Z/`, preguntar antes de sobrescribir.

## 1. Generar (desde la raíz; variantes completas porque producen los archivos)
Sea `D=docs/evidencias/vX.Y.Z`.

| Evidencia | Comando | Archivo en `$D/` |
|---|---|---|
| Dominio (JUnit) | `pnpm test:domain:breve` (escribe el JUnit igual que la completa) | copiar `apps/api/reports/junit-dominio.xml` → `junit-dominio.xml` |
| Simulador | `pnpm test:sim:breve > $D/simulador.txt` | `simulador.txt` |
| Web y móvil unitarias | `pnpm test:web:breve` y `pnpm mobile:test:breve` (guardar el resumen) | `unitarias.txt` |
| Arquitectura | `pnpm -s arch:check > $D/arch-check.txt` | `arch-check.txt` |
| Matriz de trazabilidad | `pnpm trace:matrix` | copiar `reports/trace/matriz.md` y `matriz.csv` |
| E2E web | `E2E_VERSION=vX.Y.Z pnpm test:e2e` | copiar `tests/e2e-web/test-results/junit-e2e.xml` → `junit-e2e-web.xml`; capturas en `docs/evidencias/e2e/vX.Y.Z/` |
| E2E móvil | `E2E_VERSION=vX.Y.Z pnpm test:e2e:movil` | copiar `tests/e2e-movil/test-results/junit-e2e-movil.xml`; capturas en `docs/evidencias/e2e-movil/vX.Y.Z/` |
| APK | `pnpm mobile:apk:debug` y `sha256sum apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk` | `apk.sha256` y datos en el README (también `docs/evidencias/apk/vX.Y.Z/`) |

En PowerShell, la variable va antes: `$env:E2E_VERSION='vX.Y.Z'; pnpm test:e2e`. En Bash: `E2E_VERSION=vX.Y.Z pnpm test:e2e`.
Para el APK: `aapt2 dump badging` (en `%LOCALAPPDATA%\Android\Sdk\build-tools\*\`) da applicationId, versión y minSdk.
**Nunca** copiar el APK, `.env` ni capturas con datos personales reales al paquete.

## 2. README del paquete (`$D/README.md`)
Tabla con: versión y commit del tag (`git rev-list -n1 vX.Y.Z`), fecha (UTC y Ecuador), equipo (SO, Node, JDK), y por cada evidencia el resultado resumido (p. ej. «71/71», «25 passed», «4/4 árboles sin violaciones», «Huecos: 10», SHA-256 y tamaño del APK) con el enlace al archivo. Indicar cualquier verificación que NO se pudo hacer y por qué (p. ej. APK no probado en dispositivo).

## 3. Cerrar
- Revisar que el paquete no tenga secretos (`git diff --stat`, abrir los .txt).
- Commit en una rama `feature/RNF-11-evidencia-vX.Y.Z`: `docs(evidencias): paquete de evidencias vX.Y.Z [RNF-11]`, merge `--no-ff` a develop (skill `nueva-feature`).
- Actualizar la tabla de versiones de `docs/CONTEXTO.md`.
