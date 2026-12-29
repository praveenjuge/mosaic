#!/usr/bin/env bash
# Writes a placeholder site URL and auth secret to .env.local (or the file given as
# the first argument) when it is missing, so build, dev, and tests run without
# real credentials. Values set in the environment take precedence over
# .env.local, so real keys still win.
set -euo pipefail

cd "$(dirname "$0")/.."

target="${1:-.env.local}"

if [ -f "$target" ]; then
  exit 0
fi

cat > "$target" <<ENV
VITE_SITE_URL=http://localhost:3000
BETTER_AUTH_SECRET=placeholder-secret-for-local-dev-and-tests-only
ENV
