#!/usr/bin/env bash
# Writes a placeholder auth secret to .env.local (or the file given as the first
# argument) when it is missing, so build, dev, and tests run without real
# credentials. VITE_SITE_URL stays unset on purpose: CI then builds the way a
# fresh Deploy to Cloudflare copy does. Values set in the environment take precedence over
# .env.local, so real keys still win.
set -euo pipefail

cd "$(dirname "$0")/.."

target="${1:-.env.local}"

if [ -f "$target" ]; then
  exit 0
fi

cat > "$target" <<ENV
BETTER_AUTH_SECRET=placeholder-secret-for-local-dev-and-tests-only
ENV
