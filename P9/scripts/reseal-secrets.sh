#!/usr/bin/env bash
set -euo pipefail
CERT="${CERT:-$HOME/sealed-key/tls.crt}"
GITOPS="${1:?uso: reseal-secrets.sh <ruta a sa-gitops-p8>}"
OUT="$GITOPS/secrets"
[ -f "$CERT" ] || { echo "ERROR: no existe el certificado $CERT"; exit 1; }
[ -d "$OUT" ]  || { echo "ERROR: no existe la carpeta $OUT"; exit 1; }
openssl x509 -in "$CERT" -noout || { echo "ERROR: $CERT no es un certificado válido"; exit 1; }

TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT

seal() {
  local name="$1"; shift
  kubectl create secret generic "$name" -n sa-p8 "$@" --dry-run=client -o yaml \
    | kubeseal --cert "$CERT" --format yaml > "$TMP/sealed-$name.yaml"
  [ -s "$TMP/sealed-$name.yaml" ] || { echo "ERROR: $name quedó vacío"; exit 1; }
}

seal db-credentials \
  --from-literal=DB_PASSWORD="$(openssl rand -base64 24 | tr -d '=+/')" \
  --from-literal=username=appuser
seal jwt-secrets \
  --from-literal=secret="$(openssl rand -hex 32)"
seal rabbitmq-credentials \
  --from-literal=RABBITMQ_PASSWORD="$(openssl rand -base64 24 | tr -d '=+/')"

cp "$TMP"/sealed-*.yaml "$OUT/"
cp "$CERT" "$OUT/sealed-secrets-pub.pem"
echo "OK: secretos re-sellados en $OUT"
