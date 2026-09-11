#!/bin/bash
# ============================================================================
# GENERADOR DE TAGS DINÁMICOS PARA DOCKER
# Genera tags basados en:
#   - github.sha (short) para commits en main
#   - github.ref_name (tag semántico) para releases
#   - 'latest' siempre para main y tags versionados
#
# Uso: ./gen-docker-tags.sh <REGISTRY>/<IMAGE> <GITHUB_SHA> <GITHUB_REF_NAME> <GITHUB_EVENT_NAME>
# Ejemplo: ./gen-docker-tags.sh "rodrigo150604/sa-gateway" "a78f9c1d..." "main" "push"
# Salida: (stdout) tags separados por comas
# ============================================================================

REGISTRY_IMAGE="$1"
GITHUB_SHA="$2"
GITHUB_REF_NAME="$3"
GITHUB_EVENT_NAME="$4"

# Validar inputs
if [[ -z "$REGISTRY_IMAGE" || -z "$GITHUB_SHA" || -z "$GITHUB_REF_NAME" || -z "$GITHUB_EVENT_NAME" ]]; then
  echo "Uso: $0 <REGISTRY>/<IMAGE> <GITHUB_SHA> <GITHUB_REF_NAME> <GITHUB_EVENT_NAME>"
  exit 1
fi

# Extraer short SHA (primeros 7 caracteres)
SHORT_SHA="${GITHUB_SHA:0:7}"

TAGS=()

# Caso 1: Push a main
if [[ "$GITHUB_REF_NAME" == "main" && "$GITHUB_EVENT_NAME" == "push" ]]; then
  TAGS+=("$REGISTRY_IMAGE:$SHORT_SHA")       # e.g., sa-gateway:a78f9c1
  TAGS+=("$REGISTRY_IMAGE:latest")           # e.g., sa-gateway:latest
  echo "[TAG] Push to main: SHORT_SHA + latest"

# Caso 2: Push de tag (v1.1.0, v2.0.0, etc.)
elif [[ "$GITHUB_REF_NAME" =~ ^v[0-9]+\.[0-9]+\.[0-9]+ && "$GITHUB_EVENT_NAME" == "push" ]]; then
  TAGS+=("$REGISTRY_IMAGE:$GITHUB_REF_NAME") # e.g., sa-gateway:v1.1.0
  TAGS+=("$REGISTRY_IMAGE:latest")           # e.g., sa-gateway:latest
  echo "[TAG] Push de release: $GITHUB_REF_NAME + latest"

# Caso 3: Pull Request (no pushear a registry, solo build)
elif [[ "$GITHUB_EVENT_NAME" == "pull_request" ]]; then
  TAGS+=("$REGISTRY_IMAGE:pr-$SHORT_SHA")    # e.g., sa-gateway:pr-a78f9c1 (solo para CI)
  echo "[TAG] Pull Request: pr-$SHORT_SHA (no push a registry)"

# Caso 4: Otro (rama feature, etc. — no se pushea)
else
  TAGS+=("$REGISTRY_IMAGE:branch-$SHORT_SHA") # e.g., sa-gateway:branch-a78f9c1
  echo "[TAG] Rama no main: branch-$SHORT_SHA (no push a registry)"
fi

# Retornar tags como salida estándar (para usar en workflow)
IFS=',' read -ra TAGS_ARRAY <<< "$(printf '%s,' "${TAGS[@]}" | sed 's/,$//')"
echo "${TAGS_ARRAY[@]}" | tr ' ' ','