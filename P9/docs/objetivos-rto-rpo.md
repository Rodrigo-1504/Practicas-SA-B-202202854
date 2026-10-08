# Objetivos de recuperación declarados

Fecha de declaración (UTC): 2026-10-08T06:58:43Z. Este documento se publica **antes** de la prueba oficial de recuperación.

| Objetivo | Valor declarado |
|---|---|
| RPO (pérdida máxima de datos) | 60 minutos |
| RTO (tiempo máximo de recuperación) | 30 minutos |

## Justificación del RPO
Velero respalda el namespace `sa-p8` y el disco de Postgres cada hora (Schedule `velero-sa-p8-hourly`). El peor caso es un desastre justo antes del siguiente respaldo, es decir, cerca de una hora de datos. Bajar a 15 minutos cuadruplicaría los snapshots por un sistema con pocas escrituras, y se considera un costo innecesario.

## Justificación del RTO (estimación previa, no medida)
- Crear el clúster GKE con Terraform: 8 a 12 minutos.
- Instalar ArgoCD y desplegar la plataforma (Sealed Secrets, Rollouts, Kyverno, Velero): 5 a 8 minutos.
- Restaurar el disco de Postgres desde el snapshot: unos 2 minutos.
- Rollouts canary con pausas hasta dejar todas las apps Healthy: 3 a 4 minutos.

Total estimado: 18 a 26 minutos, más margen: 30 minutos.

## Definiciones de medición
- **RTO:** tiempo entre que el entorno queda destruido y que todas las aplicaciones de ArgoCD están Healthy con los datos verificados.
- **RPO:** tiempo entre la finalización del último respaldo y el instante del desastre. La pérdida se mide con las filas insertadas después de ese respaldo.

## Escenario de la prueba
Pérdida total del entorno sin aviso: clúster, nodos y discos. No se toma ningún respaldo manual antes del desastre.

## Compromiso de honestidad
Se reportan los valores realmente medidos, aunque incumplan los objetivos. Los objetivos no se modifican después de la prueba.
