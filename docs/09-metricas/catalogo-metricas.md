# Catálogo de métricas (borrador)

Cada métrica responde una pregunta de ingeniería y tiene umbral: si no lleva a una decisión, no se mide.

| ID | Pregunta | Fórmula | Unidad | Fuente | Umbral | Si se incumple |
|---|---|---|---|---|---|---|
| M-01 | ¿La API crítica está disponible? | tiempo con /health/ready OK ÷ tiempo observado × 100 | % | monitor de salud cada 30 s | ≥ 99,5 % mensual (RNF-04) | Analizar MTTR de la API antes de escalar |
| M-02 | ¿Cada cuánto falla un sensor? | Σ tiempos en servicio ÷ n.º de fallos | h | apps/simulator/out/fallos.csv | MTTF ≥ 48 h | Priorizar redundancia del sensor |
| M-03 | ¿Qué tan confiable es el canal remoto? | maniobras CONFIRMADA_MANUAL ÷ (EJECUTADA + CONFIRMADA_MANUAL) × 100 | % | maniobras_compuertas | ≤ 10 % | Revisar actuador y enlace de comunicaciones |
| M-04 | ¿Cuánto tarda en recuperarse un sensor? | Σ duración de fallos ÷ n.º de fallos | min | fallos.csv | MTTR ≤ 60 min | Revisar logística de mantenimiento |
| M-05 | ¿Cuántos sensores informan? | sensores OK o DEGRADADO ÷ total × 100 | % | sensores_nivel | ≥ 90 % | Programar inspecciones de campo |
| M-06 | ¿Cuánto tarda en confirmarse una evacuación? | percentil 95 de (confirmada_en − emitida_en) | min | alertas_evacuacion | ≤ 45 min | Revisar protocolo con la autoridad local |
| M-07 | ¿Qué parte de los requisitos críticos tiene prueba? | requisitos críticos TRAZADO ÷ críticos × 100 | % | reports/trace/matriz.csv | 100 % (RNF-11) | Bloquea la línea base |
| M-08 | ¿Se respeta la arquitectura? | violaciones de dependency-cruiser | n.º | CI | 0 (RNF-10) | Bloquea el merge |

MTBF = MTTF + MTTR. Disponibilidad de un componente = MTTF ÷ (MTTF + MTTR).
Las métricas M-01, M-03 y M-06 se comparan antes y después del RFC-001 (MFA): el cambio no debe degradarlas.
