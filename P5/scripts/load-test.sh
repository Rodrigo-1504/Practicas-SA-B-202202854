#!/bin/bash
# load-test.sh — Prueba de carga con concurrencia creciente
# Golpea el API Gateway para disparar el HPA
# Ejecutar desde la máquina host con minikube corriendo

TARGET="http://sa-platform.local/api/health"

echo "=================================================="
echo " Prueba de carga — sa-platform"
echo " Target: $TARGET"
echo " Fecha: $(date)"
echo "=================================================="

# Fase 1: carga baja (warm-up)
echo ""
echo ">>> FASE 1: 10 usuarios concurrentes, 30 segundos"
hey -z 30s -c 10 -q 5 $TARGET

# Fase 2: carga media
echo ""
echo ">>> FASE 2: 50 usuarios concurrentes, 60 segundos"
hey -z 60s -c 50 $TARGET

# Fase 3: carga alta — aquí debería escalar el HPA
echo ""
echo ">>> FASE 3: 100 usuarios concurrentes, 60 segundos"
hey -z 60s -c 100 $TARGET

# Fase 4: carga muy alta
echo ""
echo ">>> FASE 4: 200 usuarios concurrentes, 30 segundos"
hey -z 30s -c 200 $TARGET

echo ""
echo "=================================================="
echo " Prueba finalizada. Revisar HPA con:"
echo " kubectl get hpa -n sa-p5"
echo " kubectl get pods -n sa-p5"
echo "=================================================="