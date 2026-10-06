#!/usr/bin/env bash
# Restaura el disco de Postgres desde un respaldo de Velero.
# Uso: restore-data.sh [nombre-del-respaldo | latest]
# Salida: 0 = ok, 3 = no hay respaldos con datos, otro = error
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
source "$ROOT/scripts/lib.sh"
mkdir -p "$ROOT/evidence"
LOG="$ROOT/evidence/restore-data-$(date -u +%Y%m%d-%H%M%SZ).log"
exec > >(tee -a "$LOG") 2>&1
BACKUP="${1:-latest}"

# 1. Velero listo y respaldos sincronizados desde el bucket
timeout 600 bash -c 'until kubectl -n velero get backupstoragelocation default >/dev/null 2>&1; do sleep 5; done'
kubectl -n velero wait --for=jsonpath='{.status.phase}'=Available backupstoragelocation/default --timeout=300s
timeout 600 bash -c 'until [ -n "$(kubectl -n velero get backupstoragelocation default -o jsonpath="{.status.lastSyncedTime}")" ]; do sleep 5; done'

# 2. Elegir el respaldo
if [ "$BACKUP" = "latest" ]; then
  BACKUP=""
  for _ in $(seq 1 30); do
    BACKUP="$(pick_backup)"
    if [ -n "$BACKUP" ]; then break; fi
    sleep 10
  done
  if [ -z "$BACKUP" ]; then echo "SIN_RESPALDO_CON_DATOS $(ts)"; exit 3; fi
fi
BCOMP="$(kubectl -n velero get backup "$BACKUP" -o jsonpath='{.status.completionTimestamp}')"
echo "RESPALDO_ELEGIDO $BACKUP completado=$BCOMP $(ts)"

# 3. Esperar a que ArgoCD haya creado Postgres
timeout 900 bash -c 'until kubectl -n argocd get app sa-postgres >/dev/null 2>&1; do sleep 5; done'
timeout 900 bash -c 'until kubectl -n sa-p8 get statefulset postgres >/dev/null 2>&1; do sleep 5; done'

resume_argo() {
  kubectl -n argocd patch app sa-root --type merge -p '{"spec":{"syncPolicy":{"automated":{"prune":true,"selfHeal":true}}}}' >/dev/null
  kubectl -n argocd annotate app sa-root argocd.argoproj.io/refresh=hard --overwrite >/dev/null
}
trap 'echo "FALLO. El respaldo $BACKUP sigue intacto. ArgoCD puede seguir pausado: reanúdalo con el bloque resume_argo del runbook y vuelve a ejecutar."' ERR

# 4. Pausar ArgoCD, apagar Postgres y quitar su disco vacío
T0="$(date -u +%s)"
kubectl -n argocd patch app sa-root --type merge -p '{"spec":{"syncPolicy":{"automated":null}}}' >/dev/null
kubectl -n argocd patch app sa-postgres --type merge -p '{"spec":{"syncPolicy":{"automated":null}}}' >/dev/null
echo "ARGOCD_PAUSADO $(ts)"
kubectl -n sa-p8 scale statefulset postgres --replicas=0
kubectl -n sa-p8 wait --for=delete pod/postgres-0 --timeout=180s || true
kubectl -n sa-p8 delete pvc data-postgres-0 --ignore-not-found --wait=true
echo "DISCO_ELIMINADO $(ts)"

# 5. Restaurar con Velero
RNAME="restore-$(date -u +%Y%m%d-%H%M%S)"
velero restore create "$RNAME" --from-backup "$BACKUP" --include-namespaces sa-p8 \
  --include-resources persistentvolumeclaims,persistentvolumes --wait
PHASE="$(kubectl -n velero get restore "$RNAME" -o jsonpath='{.status.phase}')"
if [ "$PHASE" != "Completed" ]; then echo "RESTORE_FALLIDO fase=$PHASE"; exit 1; fi
echo "VELERO_RESTAURACION_OK $(ts)"

# 6. Encender Postgres, devolver el control a ArgoCD y verificar el contenido
kubectl -n sa-p8 scale statefulset postgres --replicas=1
kubectl -n sa-p8 rollout status statefulset/postgres --timeout=300s
resume_argo
HUELLA="$(echo "$FPQ" | sql)"
echo "HUELLA_RESTAURADA $HUELLA"
if [ -n "${EXPECT_FP:-}" ] && [ "$HUELLA" != "$EXPECT_FP" ]; then
  echo "HUELLA_DISTINTA esperada=[$EXPECT_FP]"; exit 1
fi
T1="$(date -u +%s)"
echo "RESTAURACION_FIN $(ts) segundos=$((T1 - T0))"
