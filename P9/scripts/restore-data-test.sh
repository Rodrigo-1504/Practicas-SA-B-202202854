#!/usr/bin/env bash
# Simulacro de desastre de datos en un clúster vivo (mide pérdida y tiempo).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
source "$ROOT/scripts/lib.sh"
mkdir -p "$ROOT/evidence"
LOG="$ROOT/evidence/restore-test-$(date -u +%Y%m%dT%H%M%SZ).log"
exec > >(tee -a "$LOG") 2>&1

# Precondiciones: si algo falla aquí, no se toca nada
kubectl -n sa-p8 wait --for=condition=Ready pod/postgres-0 --timeout=60s
BACKUP="$(pick_backup)"
if [ -z "$BACKUP" ]; then echo "ABORTA: no hay respaldo con datos"; exit 3; fi
BCOMP="$(kubectl -n velero get backup "$BACKUP" -o jsonpath='{.status.completionTimestamp}')"
echo "RESPALDO_USADO $BACKUP completado=$BCOMP"
PREVIAS="$(echo "SELECT count(*) FROM dr_evidence WHERE note LIKE 'post-respaldo-%';" | sql)"
if [ "$PREVIAS" != "0" ]; then echo "ABORTA: hay filas de simulacros anteriores"; exit 1; fi
EXPECT="$(echo "$FPQ" | sql)"
echo "HUELLA_ESPERADA_TRAS_RESTAURAR $EXPECT"

# Datos posteriores al respaldo: estos son los que se perderán
echo "INSERT INTO dr_evidence (note) SELECT 'post-respaldo-' || g FROM generate_series(1,5) g;" | sql
echo "DATOS_POSTERIORES_AL_RESPALDO $(ts)"
PREV="$(echo "$FPQ" | sql)"
echo "HUELLA_PREVIA_AL_DESASTRE $PREV"

# Desastre y restauración
T0="$(date -u +%s)"
echo "DESASTRE_INICIO $(ts)"
EXPECT_FP="$EXPECT" "$ROOT/scripts/restore-data.sh" "$BACKUP"
T1="$(date -u +%s)"

RECUP="$(echo "SELECT count(*) FROM dr_evidence WHERE note LIKE 'post-respaldo-%';" | sql)"
echo "FILAS_POST_RESPALDO_RECUPERADAS $RECUP (esperado 0)"
echo "FILAS_PERDIDAS $((5 - RECUP))"
echo "TIEMPO_TOTAL_SEGUNDOS $((T1 - T0))"
echo "RPO_REAL_SEGUNDOS $((T0 - $(date -u -d "$BCOMP" +%s)))"
