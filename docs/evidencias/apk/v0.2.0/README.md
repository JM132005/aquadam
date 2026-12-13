# Evidencia · APK de depuración de la app móvil v0.2.0

Requisitos: RNF-09 (Android 10+), ADR-08 (Ionic + Capacitor), ADR-09 (consola compartida).
El APK **no se versiona** (`*.apk` en `.gitignore`); aquí queda su huella para poder verificar cualquier copia.

| Dato | Valor |
|---|---|
| Archivo | `apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk` |
| SHA-256 | `a1132b6bd54632d1ef1fd20d9b2121de63d88d33fac0219f507c2d51d1c27bef` |
| Tamaño | 9 944 294 bytes (9,48 MiB) |
| Fecha de compilación | 2026-12-07T00:33Z (2026-12-06 19:33, hora de Ecuador) |
| Compilado desde | rama `feature/RNF-09-movil-android` sobre `develop` 389c71a |
| Comando | `pnpm mobile:apk:debug` (`ng build --configuration demo` → `cap sync android` → `gradlew assembleDebug`) |
| applicationId | `ec.aquadam.control` |
| Nombre visible | AquaDam Control |
| versionName / versionCode | 0.2.0 / 2 |
| minSdkVersion / targetSdkVersion | 29 (Android 10) / 36 |
| Permisos | `INTERNET` |
| Modo | **demostración** (adaptadores mock, versión interna `0.2.0-mock`): la API aún no admite `X-Cliente: movil` (M2) |
| Firma | clave de depuración de Android (no apta para distribución) |
| Entorno | Windows 11, JDK 25 (JBR de Android Studio), Gradle 9.2.1, AGP 8.13.0, Capacitor 8 |

Datos de `aapt2 dump badging`: `package: name='ec.aquadam.control' versionCode='2' versionName='0.2.0'`, `minSdkVersion:'29'`, `targetSdkVersion:'36'`, `application-label:'AquaDam Control'`.

## Verificar una copia del APK

```powershell
Get-FileHash apps\mobile\android\app\build\outputs\apk\debug\app-debug.apk -Algorithm SHA256
```

El valor debe coincidir con `app-debug.apk.sha256`. Una compilación nueva (otra fecha u otro equipo) da otro hash: hay que registrar una evidencia nueva.
