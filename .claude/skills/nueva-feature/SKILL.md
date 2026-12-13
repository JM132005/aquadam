---
name: nueva-feature
description: Flujo de trabajo de AquaDam para cualquier tarea que cambie archivos del repositorio. Crea la rama feature/<ID>-<tema> desde develop, hace commits pequeños con el ID del requisito, corre las pruebas afectadas, integra en develop con merge --no-ff y borra la rama. Úsala al empezar cualquier cambio de código o documentación; nunca para tocar main ni para crear tags.
---

# Nueva feature (flujo de ramas de AquaDam)

Reglas fijas: nunca commit directo en `main` ni en `develop`; Claude Code no toca `main` ni crea tags (solo el responsable).

## 1. Preparar
1. `git status --short`: si hay cambios ajenos a la tarea, avisar y no mezclarlos.
2. Identificar el ID del requisito en `docs/01-requisitos/catalogo-requisitos.md` (RF-xx, RNF-xx, RN-xx, REQ-Cxx; hotfix: RFC-xxx).
3. `git checkout develop` y `git checkout -b feature/<ID>-<tema-corto>` (hotfix: `hotfix/RFC-xxx-<tema>`).

## 2. Trabajar
- Respetar las reglas de CLAUDE.md (hexagonal, pantallas en `packages/consola`, errores en `packages/contracts/src/errores.ts`).
- Trazabilidad: pruebas `[TC-nnn][ID] …` (buscar el último TC libre con `git grep -ohE "TC-[0-9]{3}" | sort -u | tail`), `@req ID` en el código, `data-req`/`appReq` en la UI.
- Commits pequeños por tema: `tipo(módulo): descripción [ID]` en español (feat, fix, test, docs, build, refactor, chore), terminando con la línea `Co-Authored-By` que indique el sistema.
- Mensajes de varias líneas: escribirlos en un archivo del scratchpad y usar `git commit -F <archivo>` (en Bash, las comillas invertidas se ejecutan).
- Nunca `git add` de `.env`, `*.apk`, `*.keystore`, `*.jks` ni `.claude/settings.local.json` / `.claude/launch.json`.

## 3. Verificar (pruebas afectadas, variantes breves)
| Cambió | Correr |
|---|---|
| `apps/api` dominio o casos de uso | `pnpm test:domain:breve` y `pnpm --filter @aquadam/api build` |
| `packages/consola` o `apps/web` | `pnpm test:web:breve` y `pnpm test:e2e:breve` |
| `apps/mobile` | `pnpm mobile:test:breve` y `pnpm test:e2e:movil:breve` |
| `packages/contracts` | `pnpm --filter @aquadam/contracts build` y luego todo |
| Imports entre capas o módulos | `pnpm arch:check` |
| IDs nuevos o documentación de requisitos | `pnpm trace:matrix` |
| Duda o cambio amplio | `pnpm verificar` (skill `verificar-todo`) |

Mostrar el resumen al usuario. Si algo falla, corregir antes de integrar: nada se da por terminado sin evidencia.

## 4. Integrar
1. `git checkout develop`
2. `git merge --no-ff feature/<ID>-<tema> -F <archivo>` con el mensaje `merge: feature/<ID>-<tema> en develop [ID]` y un resumen corto.
3. `git branch -d feature/<ID>-<tema>`
4. Actualizar `docs/CONTEXTO.md` (estado del bloque, qué sigue) si la tarea cambió el estado; ese cambio va en un commit `docs` de la rama, antes del merge.
5. No hacer push salvo que el usuario lo pida. No tocar `main`.
