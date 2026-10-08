#!/usr/bin/env bash
# Prueba de pérdida de nodo: drena un nodo mientras una sonda consulta gateway.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
mkdir -p "$ROOT/evidence"
LOG="$ROOT/evidence/node-drain-$(date -u +%Y%m%dT%H%M%SZ).log"
exec > >(tee -a "$LOG") 2>&1
ts() { date -u +%FT%TZ; }

PORT="$(kubectl -n sa-p8 get svc gateway-service -o jsonpath='{.spec.ports[0].port}')"
URL="http://gateway-service.sa-p8.svc.cluster.local:${PORT}/health"
NODE="$(kubectl -n sa-p8 get pods -l app=gateway -o jsonpath='{.items[0].spec.nodeName}')"
echo "PRUEBA_PERDIDA_DE_NODO $(ts) url=$URL nodo=$NODE"

cleanup() {
  kubectl uncordon "$NODE" >/dev/null 2>&1 || true
  kubectl -n sa-p8 delete pod probe --ignore-not-found >/dev/null 2>&1 || true
}
trap cleanup EXIT

kubectl -n sa-p8 delete pod probe --ignore-not-found --wait=true
sed -e "s#__URL__#${URL}#" -e "s#__NODE__#${NODE}#" <<'YAML' | kubectl apply -f -
apiVersion: v1
kind: Pod
metadata:
  name: probe
  namespace: sa-p8
  labels:
    app: probe
spec:
  restartPolicy: Never
  securityContext:
    runAsNonRoot: true
    runAsUser: 1000
    seccompProfile:
      type: RuntimeDefault
  affinity:
    nodeAffinity:
      requiredDuringSchedulingIgnoredDuringExecution:
        nodeSelectorTerms:
        - matchExpressions:
          - key: kubernetes.io/hostname
            operator: NotIn
            values: ["__NODE__"]
  containers:
  - name: probe
    image: busybox:1.36
    command: ["sh", "-c"]
    args:
    - |
      while true; do
        if wget -q -O /dev/null -T 2 "__URL__"; then echo "$(date -u +%T) OK"; else echo "$(date -u +%T) FALLO"; fi
        sleep 1
      done
    securityContext:
      allowPrivilegeEscalation: false
      capabilities:
        drop: ["ALL"]
    resources:
      requests: {cpu: 10m, memory: 16Mi}
      limits: {cpu: 50m, memory: 32Mi}
YAML

kubectl -n sa-p8 wait --for=condition=Ready pod/probe --timeout=120s
sleep 8
BASE_OK="$(kubectl -n sa-p8 logs probe | grep -c ' OK$' || true)"
BASE_KO="$(kubectl -n sa-p8 logs probe | grep -c ' FALLO$' || true)"
echo "LINEA_BASE ok=$BASE_OK fallos=$BASE_KO"
if [ "$BASE_OK" -lt 3 ] || [ "$BASE_KO" -gt 0 ]; then
  echo "ABORTA: la sonda no funciona antes del drenaje; no se toca ningun nodo"
  kubectl -n sa-p8 logs probe | tail -5
  exit 1
fi

echo "DRENAJE_INICIO $(ts)"
kubectl drain "$NODE" --ignore-daemonsets --delete-emptydir-data --timeout=300s
echo "DRENAJE_FIN $(ts)"
sleep 20
kubectl -n sa-p8 get pods -o wide

LOGS="$(kubectl -n sa-p8 logs probe)"
OK="$(echo "$LOGS" | grep -c ' OK$' || true)"
KO="$(echo "$LOGS" | grep -c ' FALLO$' || true)"
RACHA="$(echo "$LOGS" | awk '/FALLO/{c++; if(c>m)m=c; next}{c=0} END{print m+0}')"
echo "RESULTADO_SONDA ok=$OK fallos=$KO racha_max_fallos=$RACHA"
kubectl -n argocd get applications
