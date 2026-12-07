#!/usr/bin/env bash
set -euo pipefail

BACKUP_HOME="${BACKUP_HOME:-/app/app_widget_backup}"
ENV_FILE="${BACKUP_HOME}/backup.env"

if [[ ! -f "${ENV_FILE}" ]]; then
  echo "$(date -Iseconds) ERROR missing ${ENV_FILE}" >&2
  exit 1
fi

set -a
source "${ENV_FILE}"
set +a

: "${DB_HOST:?}" "${DB_USER:?}" "${DB_PASSWORD:?}"
DB_PORT="${DB_PORT:-5432}"
DB_NAME="${DB_NAME:-postgres}"
PG_IMAGE="${PG_IMAGE:-postgres:17-alpine}"
KEEP_LOCAL="${KEEP_LOCAL:-30}"
KEEP_REMOTE_DAYS="${KEEP_REMOTE_DAYS:-30}"
RCLONE_REMOTE="${RCLONE_REMOTE:-}"

DUMP_DIR="${BACKUP_HOME}/dumps"
mkdir -p "${DUMP_DIR}"
STAMP="$(TZ=Asia/Ho_Chi_Minh date +%Y-%m-%d-%H%M)"
TARGET="${DUMP_DIR}/embedify-${STAMP}.sql.gz"
PARTIAL="${TARGET}.partial"

docker run --rm \
  -e PGPASSWORD="${DB_PASSWORD}" \
  "${PG_IMAGE}" \
  pg_dump \
    --host="${DB_HOST}" --port="${DB_PORT}" --username="${DB_USER}" --dbname="${DB_NAME}" \
    --schema=public \
    --exclude-table-data=public.haravan_sessions \
    --exclude-table-data=public.haravan_oauth_states \
    --no-owner \
  | gzip -9 > "${PARTIAL}"

if [[ ! -s "${PARTIAL}" ]] || ! gzip -t "${PARTIAL}"; then
  rm -f "${PARTIAL}"
  echo "$(date -Iseconds) ERROR dump empty or corrupt" >&2
  exit 1
fi
mv "${PARTIAL}" "${TARGET}"

ls -1t "${DUMP_DIR}"/embedify-*.sql.gz 2>/dev/null | tail -n +"$((KEEP_LOCAL + 1))" | xargs -r rm -f

if [[ -n "${RCLONE_REMOTE}" ]]; then
  rclone copy "${TARGET}" "${RCLONE_REMOTE}"
  rclone delete "${RCLONE_REMOTE}" --min-age "${KEEP_REMOTE_DAYS}d" --include "embedify-*.sql.gz"
fi

echo "$(date -Iseconds) OK $(basename "${TARGET}") $(du -h "${TARGET}" | cut -f1)"
