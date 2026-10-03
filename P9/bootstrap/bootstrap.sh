#!/usr/bin/env bash
set -euo pipefail
: "${PROJECT_ID:?exporta PROJECT_ID antes de ejecutar}"
export TF_VAR_project_id="$PROJECT_ID"
ZONE="${ZONE:-us-central1-a}"
CLUSTER="${CLUSTER:-sa-cluster-p9}"

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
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

  kubectl -n argocd get applications
  echo "BOOTSTRAP_END $(ts) elapsed=$(( $(date -u +%s) - START ))s"
} 2>&1 | tee "$LOG"
