#!/usr/bin/env bash
# Builds the images on this machine (ARM, matching the t4g instance), copies them plus the
# compose file, Caddyfile and .env.production to the server, and (re)starts the stack.
#   ./deploy/aws/ship.sh [host-ip]
set -euo pipefail
cd "$(dirname "$0")/../.."
HOST_IP="${1:-$(cat deploy/aws/.host)}"
KEY_FILE="${KEY_FILE:-$HOME/.ssh/ownstream-aws}"
SSH="ssh -i $KEY_FILE -o StrictHostKeyChecking=accept-new -o ConnectTimeout=10 ubuntu@$HOST_IP"
VERSION="$(git rev-parse --short HEAD 2>/dev/null || date +%Y%m%d%H%M)"

pnpm -s check:env

echo "▶ Waiting for the server to finish first-boot setup (Docker install)…"
for i in $(seq 1 60); do $SSH 'test -f /var/lib/cloud/ownstream-ready' 2>/dev/null && break; sleep 5; done
$SSH 'docker version --format "  docker {{.Server.Version}}"'

echo "▶ Building images ($VERSION, linux/arm64)…"
docker build --platform linux/arm64 -f apps/server/Dockerfile --build-arg APP_VERSION="$VERSION" -t "ownstream-server:$VERSION" .
docker build --platform linux/arm64 -f apps/web/Dockerfile -t "ownstream-web:$VERSION" .

echo "▶ Uploading images…"
docker save "ownstream-server:$VERSION" "ownstream-web:$VERSION" | gzip -1 | $SSH 'gunzip | docker load'

echo "▶ Uploading config…"
$SSH 'mkdir -p /opt/ownstream/deploy && umask 077'
scp -i "$KEY_FILE" -q docker-compose.prod.yml "ubuntu@$HOST_IP:/opt/ownstream/"
scp -i "$KEY_FILE" -q deploy/Caddyfile deploy/backup.sh "ubuntu@$HOST_IP:/opt/ownstream/deploy/"
scp -i "$KEY_FILE" -q .env.production "ubuntu@$HOST_IP:/opt/ownstream/.env.production"
$SSH 'chmod 600 /opt/ownstream/.env.production'

echo "▶ Starting stack…"
$SSH "cd /opt/ownstream && APP_VERSION=$VERSION docker compose -f docker-compose.prod.yml --env-file .env.production up -d --no-build --remove-orphans && docker image prune -f >/dev/null"
$SSH 'cd /opt/ownstream && sleep 8 && docker compose -f docker-compose.prod.yml --env-file .env.production ps --format "  {{.Service}}: {{.Status}}"'
echo "✅ Deployed $VERSION to $HOST_IP"
