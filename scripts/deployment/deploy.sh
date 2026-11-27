#!/usr/bin/env bash

set -e

if ! pnpm exec vercel whoami </dev/null >/dev/null 2>&1; then
  echo "🔑 Logging in to Vercel..."
  pnpm exec vercel login
fi

if [ ! -f .vercel/project.json ]; then
  echo "🔗 Linking to the Vercel project..."
  pnpm exec vercel link --yes --project orbis-polsar-studio --scope boseriko
fi

echo "🚀 Deploying to Vercel..."
pnpm exec vercel deploy --prod "$@"
