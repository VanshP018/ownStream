#!/usr/bin/env sh
# Nightly logical backup of the bundled Postgres, keeping 14 days.
# Cron (as the deploy user):  15 3 * * *  /opt/ownstream/deploy/backup.sh >> /var/log/ownstream-backup.log 2>&1
# Copy the files off the server too (e.g. rclone to S3/B2); a backup on the same disk isn't a backup.
set -eu
cd "$(dirname "$0")/.."
BACKUP_DIR="${BACKUP_DIR:-/var/backups/ownstream}"
KEEP_DAYS="${KEEP_DAYS:-14}"
mkdir -p "$BACKUP_DIR"
STAMP=$(date -u +%Y%m%dT%H%M%SZ)
docker compose -f docker-compose.prod.yml --env-file .env.production exec -T postgres \
  sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom' > "$BACKUP_DIR/ownstream-$STAMP.dump"
find "$BACKUP_DIR" -name 'ownstream-*.dump' -mtime +"$KEEP_DAYS" -delete
echo "backup ok: $BACKUP_DIR/ownstream-$STAMP.dump"
