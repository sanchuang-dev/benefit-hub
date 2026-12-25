#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="${BENEFIT_REAL_ENV_FILE:-$ROOT_DIR/.env.real.local}"

if [[ ! -f "$ENV_FILE" ]]; then
  cat <<'EOF'
[benefit-hub] real-data mode config file not found.

Expected:
  .env.real.local

Quick start:
  cp scripts/dev-real.env.example .env.real.local
  # then fill real supplier credentials locally (never commit)

You can also override file path:
  BENEFIT_REAL_ENV_FILE=/abs/path/to/real.env pnpm dev:real
EOF
  exit 1
fi

set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a

required_vars=(
  YANGMAO_INRICE_BASE_URL
  YANGMAO_INRICE_APP_KEY
  YANGMAO_INRICE_APP_SECRET
)

missing=()
for key in "${required_vars[@]}"; do
  if [[ -z "${!key:-}" ]]; then
    missing+=("$key")
  fi
done

if (( ${#missing[@]} > 0 )); then
  echo "[benefit-hub] missing required real-data env vars in $ENV_FILE:"
  printf '  - %s\n' "${missing[@]}"
  exit 1
fi

export BENEFIT_A_LIVE_WRITE_ENABLED="${BENEFIT_A_LIVE_WRITE_ENABLED:-false}"
export BENEFIT_B_LIVE_WRITE_ENABLED="${BENEFIT_B_LIVE_WRITE_ENABLED:-false}"
export BENEFIT_D_LIVE_WRITE_ENABLED="${BENEFIT_D_LIVE_WRITE_ENABLED:-false}"

if [[ "$BENEFIT_A_LIVE_WRITE_ENABLED" == "true" || "$BENEFIT_B_LIVE_WRITE_ENABLED" == "true" || "$BENEFIT_D_LIVE_WRITE_ENABLED" == "true" ]]; then
  if [[ "${BENEFIT_REAL_MODE_CONFIRM:-}" != "I_UNDERSTAND_LIVE_WRITES" ]]; then
    cat <<'EOF'
[benefit-hub] live write flags are enabled, but confirmation is missing.

To proceed, set:
  BENEFIT_REAL_MODE_CONFIRM=I_UNDERSTAND_LIVE_WRITES

This guard prevents accidental real quota/balance deductions in local mode.
EOF
    exit 1
  fi
fi

echo "[benefit-hub] starting real-data mode"
echo "  env file: $ENV_FILE"
echo "  live writes: A=$BENEFIT_A_LIVE_WRITE_ENABLED B=$BENEFIT_B_LIVE_WRITE_ENABLED D=$BENEFIT_D_LIVE_WRITE_ENABLED"
echo "  supplier master key: $([[ -n "${BENEFIT_SUPPLIER_MASTER_KEY:-}" ]] && echo configured || echo not-configured)"

cd "$ROOT_DIR"
pnpm dev
