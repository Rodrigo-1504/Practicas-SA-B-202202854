ts()  { date -u +%FT%TZ; }
sql() { kubectl -n sa-p8 exec -i postgres-0 -- sh -c 'psql -U "$POSTGRES_USER" -d appdb -v ON_ERROR_STOP=1 -At'; }
FPQ="SELECT count(*) || ' filas, huella ' || md5(string_agg(note, ',' ORDER BY id)) FROM dr_evidence;"

# Imprime el último respaldo Completed que incluye al menos 1 snapshot de volumen.
# Con ONLY_BEFORE_CLUSTER=1 solo considera respaldos anteriores a la creación de Velero en este clúster.
pick_backup() {
  local limit="9999-12-31T00:00:00Z"
  if [ "${ONLY_BEFORE_CLUSTER:-0}" = "1" ]; then
    limit="$(kubectl get ns velero -o jsonpath='{.metadata.creationTimestamp}')"
  fi
  velero backup get -o json | jq -r --arg t "$limit" \
    '[(.items // [.])[] | select(.status.phase=="Completed" and ((.status.volumeSnapshotsCompleted // 0) >= 1) and (.status.startTimestamp < $t))] | sort_by(.status.startTimestamp) | last | .metadata.name // empty'
}
