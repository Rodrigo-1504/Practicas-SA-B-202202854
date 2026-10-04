#!/usr/bin/env bash
set -euo pipefail
mkdir -p "$(dirname "$0")/../evidence"
OUT="$(dirname "$0")/../evidence/fingerprint-${1:-seed}-$(date -u +%Y%m%dT%H%M%SZ).txt"

kubectl -n sa-p8 exec -i postgres-0 -- sh -c 'psql -U "$POSTGRES_USER" -d appdb -v ON_ERROR_STOP=1' <<'SQL' | tee "$OUT"
CREATE TABLE IF NOT EXISTS dr_evidence (id serial PRIMARY KEY, note text NOT NULL, created_at timestamptz DEFAULT now());
INSERT INTO dr_evidence (note) SELECT 'registro-' || g FROM generate_series(1,100) g WHERE NOT EXISTS (SELECT 1 FROM dr_evidence);
SELECT count(*) AS filas, md5(string_agg(note, ',' ORDER BY id)) AS huella FROM dr_evidence;
SQL
echo "Huella guardada en $OUT"
