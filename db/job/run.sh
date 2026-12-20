#!/bin/sh
set -eu

# Bootstrap is a one-time operation in a fresh development database.
if [ -n "${BOOTSTRAP_PASSWORD:-}" ]; then
  test "$RAILWAY_ENVIRONMENT_NAME" = development
  test "$DB_HOST" = postgres.railway.internal
  PGPASSWORD="$BOOTSTRAP_PASSWORD" psql -X -q -1 -v ON_ERROR_STOP=1 \
    -h "$DB_HOST" -p "$DB_PORT" -U postgres -d "$DB_NAME" -f db/init.sql
  unset BOOTSTRAP_PASSWORD
fi

node db/migrate.mjs
echo "Drizzle migrations complete"
if [ -n "${APP_PASSWORD:-}" ]; then
  node db/job/verify.mjs
fi
