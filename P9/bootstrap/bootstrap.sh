#!/usr/bin/env bash
set -euo pipefail
: "${PROJECT_ID:?exporta PROJECT_ID antes de ejecutar}"
export TF_VAR_project_id="$PROJECT_ID"
ZONE="${ZONE:-us-central1-a}"
CLUSTER="${CLUSTER:-sa-cluster-p9}"

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
mkdir -p "$ROOT/evidence"
LOG="$ROOT/evidence/bootstrap-$(date -u +%Y%m%dT%H%M%SZ).log"
ts() { date -u +%FT%TZ; }
START=$(date -u +%s)

{
  echo "BOOTSTRAP_START $(ts)"
  cd "$ROOT/terraform"
  terraform init -input=false -upgrade
  terraform apply -auto-approve -input=false
  echo "TERRAFORM_DONE $(ts)"

  gcloud container clusters get-credentials "$CLUSTER" --zone "$ZONE" --project "$PROJECT_ID"
  kubectl -n argocd wait --for=condition=Available deployment --all --timeout=300s
  echo "ARGOCD_READY $(ts)"

  set +e
  ONLY_BEFORE_CLUSTER=1 "$ROOT/scripts/restore-data.sh" latest
  rc=$?
  set -e
  if [ "$rc" -eq 3 ]; then
    echo "SIN_RESPALDO_DISPONIBLE $(ts): se continua con base vacia"
  elif [ "$rc" -ne 0 ]; then
    echo "RESTAURACION_FALLIDA rc=$rc $(ts)"; exit "$rc"
  else
    echo "DATOS_RESTAURADOS $(ts)"
  fi

  PENDIENTES=""
  for _ in $(seq 1 90); do
    PENDIENTES="$(kubectl -n argocd get applications -o json | jq -r '[.items[] | select(.status.health.status != "Healthy") | .metadata.name] | join(",")')"
    if [ -z "$PENDIENTES" ]; then break; fi
    sleep 10
  done
  echo "SISTEMA_SANO $(ts) pendientes=[${PENDIENTES}]"
  kubectl -n argocd get applications
  echo "BOOTSTRAP_END $(ts) elapsed=$(( $(date -u +%s) - START ))s"
} 2>&1 | tee "$LOG"
