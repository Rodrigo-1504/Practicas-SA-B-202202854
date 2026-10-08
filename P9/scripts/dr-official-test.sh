#!/usr/bin/env bash
# Prueba oficial de recuperación: destruye el entorno, lo reconstruye y mide RTO y RPO.
set -euo pipefail
: "${PROJECT_ID:?exporta PROJECT_ID}"
export TF_VAR_project_id="$PROJECT_ID"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
source "$ROOT/scripts/lib.sh"
mkdir -p "$ROOT/evidence"
LOG="$ROOT/evidence/dr-official-$(date -u +%Y%m%dT%H%M%SZ).log"
exec > >(tee -a "$LOG") 2>&1

# 0. Precondiciones: si algo falla aquí, no se destruye nada
MIN="$(date -u +%-M)"
if [ "${FORCE:-0}" != "1" ] && { [ "$MIN" -lt 3 ] || [ "$MIN" -gt 35 ]; }; then
  echo "ABORTA: estamos en el minuto $MIN. Ejecuta entre los minutos 03 y 35 de la hora (UTC) para que el respaldo horario no interfiera."
  exit 1
fi
kubectl -n sa-p8 wait --for=condition=Ready pod/postgres-0 --timeout=60s
BACKUP="$(pick_backup)"
if [ -z "$BACKUP" ]; then echo "ABORTA: no hay respaldo con datos"; exit 3; fi
BCOMP="$(kubectl -n velero get backup "$BACKUP" -o jsonpath='{.status.completionTimestamp}')"
PREVIAS="$(echo "SELECT count(*) FROM dr_evidence WHERE note LIKE 'post-respaldo-%';" | sql)"
if [ "$PREVIAS" != "0" ]; then echo "ABORTA: hay filas de simulacros anteriores"; exit 1; fi
EXPECT="$(echo "$FPQ" | sql)"
echo "PRUEBA_OFICIAL_INICIO $(ts)"
echo "RESPALDO_VIGENTE $BACKUP completado=$BCOMP"
echo "HUELLA_ESPERADA_TRAS_RECUPERAR $EXPECT"

# 1. Datos posteriores al respaldo (se perderán)
echo "INSERT INTO dr_evidence (note) SELECT 'post-respaldo-' || g FROM generate_series(1,5) g;" | sql
echo "DATOS_POSTERIORES_AL_RESPALDO $(ts)"

# 2. Desastre: destrucción total, sin respaldo previo
T_D0="$(date -u +%s)"
echo "DESASTRE_INICIO $(ts)"
(cd "$ROOT/terraform" && terraform destroy -auto-approve -input=false)
T_D1="$(date -u +%s)"
echo "ENTORNO_DESTRUIDO $(ts) destruccion_segundos=$((T_D1 - T_D0))"

# 3. Recuperación
echo "RECUPERACION_INICIO $(ts)"
"$ROOT/bootstrap/bootstrap.sh"

# 4. Verificación
HUELLA="$(echo "$FPQ" | sql)"
RECUP="$(echo "SELECT count(*) FROM dr_evidence WHERE note LIKE 'post-respaldo-%';" | sql)"
T_END="$(date -u +%s)"
echo "HUELLA_TRAS_RECUPERAR $HUELLA"
if [ "$HUELLA" = "$EXPECT" ]; then echo "VERIFICACION_DATOS OK"; else echo "VERIFICACION_DATOS DISTINTA esperada=[$EXPECT]"; fi
echo "FILAS_POST_RESPALDO_RECUPERADAS $RECUP"
echo "FILAS_PERDIDAS $((5 - RECUP))"
echo "RTO_REAL_SEGUNDOS $((T_END - T_D1))"
echo "TIEMPO_DESDE_INICIO_DE_DESTRUCCION_SEGUNDOS $((T_END - T_D0))"
echo "RPO_REAL_SEGUNDOS $((T_D0 - $(date -u -d "$BCOMP" +%s)))"
echo "PRUEBA_OFICIAL_FIN $(ts)"
kubectl -n argocd get applications
