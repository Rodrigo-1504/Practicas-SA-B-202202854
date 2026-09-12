#!/bin/bash
# ============================================================================
# HEALTH CHECK POST-DEPLOY
# Valida que todos los pods activos estén Ready en el namespace
# Uso: ./health-check.sh <NAMESPACE> <TIMEOUT_SEC>
# Ejemplo: ./health-check.sh "sa-p6" 120
# ============================================================================

NAMESPACE="${1:-sa-p6}"
TIMEOUT="${2:-120}"
INTERVAL=5

echo "Validando health de pods en namespace: $NAMESPACE"
echo "Timeout: ${TIMEOUT}s, Intervalo check: ${INTERVAL}s"

ELAPSED=0
while [ $ELAPSED -lt $TIMEOUT ]; do
  POD_OUTPUT=$(kubectl get pods -n "$NAMESPACE" --no-headers 2>/dev/null || true)

  if [ -z "$POD_OUTPUT" ]; then
    echo "[$((ELAPSED))s] Esperando creación de pods..."
    sleep $INTERVAL
    ELAPSED=$((ELAPSED + INTERVAL))
    continue
  fi

  # Filtrar pods activos (excluir CronJobs o Jobs finalizados con éxito)
  ACTIVE_PODS=$(echo "$POD_OUTPUT" | grep -v -E "Completed|Succeeded" || true)

  if [ -z "$ACTIVE_PODS" ]; then
    echo "TODOS LOS PODS HAN COMPLETADO SU EJECUCIÓN EXITOSAMENTE"
    kubectl get pods -n "$NAMESPACE" -o wide
    exit 0
  fi

  TOTAL_ACTIVE=$(echo "$ACTIVE_PODS" | wc -l)

  # Contar cuántos pods activos tienen sus contenedores en 1/1, 2/2, etc.
  READY_COUNT=0
  while read -r line; do
    [ -z "$line" ] && continue
    READY_STATUS=$(echo "$line" | awk '{print $2}')
    DESIRED=$(echo "$READY_STATUS" | cut -d'/' -f2)
    CURRENT=$(echo "$READY_STATUS" | cut -d'/' -f1)
    if [ "$CURRENT" -eq "$DESIRED" ] && [ "$DESIRED" -gt 0 ]; then
      READY_COUNT=$((READY_COUNT + 1))
    fi
  done <<< "$ACTIVE_PODS"

  echo "[$((ELAPSED))s] Pods activos Ready: $READY_COUNT/$TOTAL_ACTIVE"

  # Si todos los pods activos están Ready, finalizar con éxito
  if [ "$READY_COUNT" -eq "$TOTAL_ACTIVE" ] && [ "$TOTAL_ACTIVE" -gt 0 ]; then
    echo "TODOS LOS PODS ACTIVOS ESTÁN READY"
    kubectl get pods -n "$NAMESPACE" -o wide
    exit 0
  fi

  sleep $INTERVAL
  ELAPSED=$((ELAPSED + INTERVAL))
done

echo "TIMEOUT: No todos los pods llegaron a Ready en ${TIMEOUT}s"
kubectl get pods -n "$NAMESPACE" -o wide
exit 1