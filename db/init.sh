#!/bin/sh
# Run without a TTY so psql reads both password prompts from the pipe.
# \password encrypts on the client before sending SQL to the server.
set -eu
: "${MIGRATION_PASSWORD:?}" "${APP_PASSWORD:?}" "${POSTGRES_DB:?}"
printf '%s\n' "$MIGRATION_PASSWORD" "$MIGRATION_PASSWORD" "$APP_PASSWORD" "$APP_PASSWORD" |
  psql -X -q -1 -v ON_ERROR_STOP=1 -U postgres -d "$POSTGRES_DB" \
    -c 'CREATE ROLE pot_migrator LOGIN' \
    -c '\password pot_migrator' \
    -c 'CREATE ROLE pot_app LOGIN' \
    -c '\password pot_app' \
    -c 'DO $$ BEGIN EXECUTE format($sql$GRANT CREATE ON DATABASE %I TO pot_migrator$sql$, current_database()); END $$'
