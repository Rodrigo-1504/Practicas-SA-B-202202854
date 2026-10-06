#!/usr/bin/env bash
# Respaldo final de 30 días y luego destroy. Se detiene si el respaldo no incluye el disco.
set -euo pipefail
: "${PROJECT_ID:?exporta PROJECT_ID}"
export TF_VAR_project_id="$PROJECT_ID"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
NAME="antes-de-destroy-$(date -u +%Y%m%d-%H%M%S)"

velero backup create "$NAME" --include-namespaces sa-p8 --exclude-resources secrets \
  --snapshot-volumes --ttl 720h --wait
PHASE="$(kubectl -n velero get backup "$NAME" -o jsonpath='{.status.phase}')"
SNAPS="$(kubectl -n velero get backup "$NAME" -o jsonpath='{.status.volumeSnapshotsCompleted}')"
if [ "$PHASE" != "Completed" ] || [ "${SNAPS:-0}" -lt 1 ]; then
  echo "ABORTA: respaldo $NAME fase=$PHASE snapshots=${SNAPS:-0}. No se destruye nada."; exit 1
fi
echo "RESPALDO_FINAL_OK $NAME snapshots=$SNAPS"

cd "$ROOT/terraform"
terraform destroy -auto-approve -input=false
echo "--- recursos que pueden seguir cobrando ---"
gcloud compute disks list --project "$PROJECT_ID"
gcloud compute forwarding-rules list --project "$PROJECT_ID"
gcloud compute addresses list --project "$PROJECT_ID"
