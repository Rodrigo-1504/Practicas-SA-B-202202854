#!/bin/bash
# ============================================================================
# HEALTH CHECK POST-DEPLOY
# Valida que todos los pods estén en estado Ready en el namespace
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
  # Contar pods Ready vs Total
  READY=$(kubectl get pods -n "$NAMESPACE" -o jsonpath='{.items[?(@.status.conditions[?(@.type=="Ready")].status=="True")].metadata.name}' | wc -w)
  TOTAL=$(kubectl get pods -n "$NAMESPACE" -o jsonpath='{.items[*].metadata.name}' | wc -w)
  
  echo "[$((ELAPSED))s] Ready: $READY/$TOTAL"
  
  # Si todos están Ready, éxito
  if [ "$READY" -eq "$TOTAL" ] && [ "$TOTAL" -gt 0 ]; then
    echo "TODOS LOS PODS ESTÁN READY"
    kubectl get pods -n "$NAMESPACE" -o wide
    exit 0
  fi
  
  # Si hay algún pod en error, fallar rápido
  if kubectl get pods -n "$NAMESPACE" -o jsonpath='{.items[?(@.status.phase=="Failed")].metadata.name}' | grep -q . ; then
    echo "HAY PODS EN ESTADO Failed"
    kubectl get pods -n "$NAMESPACE" -o wide
    exit 1
  fi
  
  sleep $INTERVAL
  ELAPSED=$((ELAPSED + INTERVAL))
done

echo "TIMEOUT: No todos los pods llegaron a Ready en ${TIMEOUT}s"
kubectl get pods -n "$NAMESPACE" -o wide
exit 1