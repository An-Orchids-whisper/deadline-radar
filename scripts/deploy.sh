#!/usr/bin/env bash
# Deploy to Vercel without a Git remote.
#
# The usual route is a Git push, but the workspace this was built in refuses
# remote changes, so the CLI path is kept here:
#
#   VERCEL_TOKEN=... ./scripts/deploy.sh
#
# The token is a Vercel account token (vercel.com/account/tokens). Nothing else
# in this repo needs it.
set -euo pipefail
: "${VERCEL_TOKEN:?set VERCEL_TOKEN first}"
cd "$(dirname "$0")/.."
npx --yes vercel@latest deploy --prod --yes --token "$VERCEL_TOKEN" "$@"
