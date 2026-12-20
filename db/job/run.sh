#!/bin/sh
set -eu

# Bootstrap is a one-time operation in a fresh development database.
if [ -n "${BOOTSTRAP_PASSWORD:-}" ]; then
  test "$RAILWAY_ENVIRONMENT_NAME" = development
  test "$DB_HOST" = postgres.railway.internal
  PGPASSWORD="$BOOTSTRAP_PASSWORD" PGHOST="$DB_HOST" PGPORT="$DB_PORT" \
    POSTGRES_DB="$DB_NAME" sh db/init.sh
  unset BOOTSTRAP_PASSWORD
fi

node db/migrate.mjs
echo "Drizzle migrations complete"
if [ -n "${APP_PASSWORD:-}" ]; then
  node db/job/verify.mjs
fi
