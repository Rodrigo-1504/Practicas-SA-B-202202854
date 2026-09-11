#!/bin/bash
# ============================================================================
# SMOKE TEST - Python Services (Flask/FastAPI)
# Inicia el servidor, espera a que esté listo, valida endpoint, termina
# Uso: ./test-python-smoke.sh <SERVICE_NAME> <PORT> <TIMEOUT_SEC>
# Ejemplo: ./test-python-smoke.sh "reservas-service" 5002 15
# ============================================================================

SERVICE_NAME="${1:-reservas-service}"
PORT="${2:-5002}"
TIMEOUT="${3:-15}"
HEALTH_PATH="${4:-/}"

set -e

echo "[SMOKE TEST] Iniciando test para: $SERVICE_NAME (puerto $PORT)"

# Iniciar servicio en background
# Nota: asume que 'python run.py' está configurado en el entrypoint
python run.py &
PID=$!
echo "Proceso iniciado con PID: $PID"

# Función para limpiar en caso de error
cleanup() {
  echo "Limpiando (matando PID $PID)..."
  kill $PID 2>/dev/null || true
  wait $PID 2>/dev/null || true
}
trap cleanup EXIT

# Esperar a que el servidor esté listo (max TIMEOUT segundos)
echo "Esperando a que $SERVICE_NAME esté listo (max $TIMEOUT seg)..."
ELAPSED=0
while [ $ELAPSED -lt $TIMEOUT ]; do
  if curl -sf "http://localhost:$PORT$HEALTH_PATH" > /dev/null 2>&1; then
    echo "$SERVICE_NAME respondiendo en puerto $PORT"
    exit 0
  fi
  sleep 1
  ELAPSED=$((ELAPSED + 1))
  echo -n "."
done

echo ""
echo "FALLO: $SERVICE_NAME no respondió en $TIMEOUT segundos"
exit 1