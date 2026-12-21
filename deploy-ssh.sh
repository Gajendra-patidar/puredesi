#!/usr/bin/env bash
set -euo pipefail

# Pure Desi SSH Production Deploy Script for pure-desi.com
# Usage:
#   SSH_HOST="u679309102@your-server-ip" SSH_PORT="65002" REMOTE_DIR="~/domains/pure-desi.com/public_html" ./deploy-ssh.sh
#
# Or pass as arguments:
#   ./deploy-ssh.sh u679309102@your-server-ip 65002 ~/domains/pure-desi.com/public_html

SSH_HOST="${1:-${SSH_HOST:-}}"
SSH_PORT="${2:-${SSH_PORT:-22}}"
REMOTE_DIR="${3:-${REMOTE_DIR:-}}"

if [[ -z "$SSH_HOST" || -z "$REMOTE_DIR" ]]; then
  echo "Usage: SSH_HOST=user@host SSH_PORT=65002 REMOTE_DIR=/path/to/public_html ./deploy-ssh.sh"
  echo "   or: ./deploy-ssh.sh <user@host> [port] <remote_dir>"
  exit 1
fi

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SERVER_DIR="$ROOT_DIR/server"

echo "=== Pure Desi SSH Deploy (pure-desi.com) ==="

echo "[1/4] Building React frontend in server/..."
cd "$SERVER_DIR"
npm ci
npm run build
rm -f public/hot

echo "[2/4] Syncing project files to $SSH_HOST:$REMOTE_DIR..."
cd "$ROOT_DIR"
rsync -avz --delete \
  -e "ssh -p $SSH_PORT" \
  --exclude='.git' \
  --exclude='/node_modules' \
  --exclude='/server/node_modules' \
  --exclude='/server/vendor' \
  --exclude='/server/.env' \
  --exclude='/server/public/hot' \
  --exclude='/server/storage/logs/*.log' \
  --exclude='/server/public/uploads/products/*' \
  --exclude='/server/database/*.sqlite' \
  ./ "$SSH_HOST:$REMOTE_DIR/"

echo "[3/4] Installing Composer dependencies & configuring Laravel on server..."
ssh -p "$SSH_PORT" "$SSH_HOST" bash -s <<EOF
set -euo pipefail
cd "$REMOTE_DIR/server"

if [ ! -f .env ]; then
  cp .env.example .env
fi

mkdir -p public/uploads/products storage/framework/{sessions,views,cache} storage/logs bootstrap/cache
touch public/uploads/products/.gitkeep
chmod -R 775 storage bootstrap/cache

composer install --no-dev --optimize-autoloader --no-interaction --prefer-dist
php artisan migrate --force
php artisan config:clear
php artisan route:clear
php artisan view:clear
php artisan config:cache
php artisan route:cache
php artisan view:cache
EOF

echo "[4/4] DONE! https://pure-desi.com is updated."
