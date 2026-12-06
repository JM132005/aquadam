# Modelo hidráulico simplificado (P5)

Implementación: `apps/api/src/modules/hydraulic-simulation/domain/hidraulica.ts` · Pruebas: TC-500…TC-503.

## Ecuaciones

| Régimen | Condición | Caudal |
|---|---|---|
| Sin descarga | nivel ≤ cota del umbral, o apertura 0 | Q = 0 |
| Orificio | abertura a < carga H | Q = Cd · b · a · √(2 g h), con h = H − a/2 |
| Vertedero | a ≥ H (la lámina no toca el borde de la compuerta) | Q = 0,42 · b · √(2 g) · H^1,5 |

b = ancho de la compuerta, a = (apertura % / 100) · altura máxima, H = nivel − cota del umbral, Cd = 0,61 por defecto.

## Propagación aguas abajo

- Celeridad de la onda: c = 1,5 + 0,002 · Q (m/s), acotada a [1,5 ; 6].
- Tiempo de llegada a una zona: distancia / c.
- Altura de lámina: h ≈ 0,35 · Q^0,4 (relación empírica de cauce ancho).
- Una zona se considera afectada si Q supera su umbral: ALTO 150, MEDIO 400, BAJO 900 m³/s.

## Límites (riesgo residual)

El modelo no considera hidrograma de entrada, rugosidad del cauce, confluencias ni remanso.
Sirve para comparar escenarios y ordenar decisiones; no sustituye un modelo calibrado (HEC-RAS o similar).
Por eso la autorización exige simular (RN-05) pero la decisión final es del ingeniero, y queda auditada.
