# Railway deployment runbook

The Commonpot project has separate development and production environments. The development web service tracks `develop`. Production tracks `main` and remains unreleased. Production PostgreSQL, credentials, origin and live cross-environment verification are deferred until release preparation. Never use development credentials for production.

## Service configuration

Use Railway environment-local references. Keep secret values out of source, terminal output and issue text. Only the web service has a public domain. Leave PostgreSQL and the migration job on the private network without TCP proxies.

| Service | Variables and settings |
| --- | --- |
| Postgres | Railway PostgreSQL 18 with persistent storage. Supplies PGHOST, PGPORT, PGDATABASE and PGPASSWORD. |
| commonpot | DB_HOST, DB_PORT and DB_NAME reference the matching Postgres variables. APP_PASSWORD is the random password for pot_app. Use the environment-specific Railway public domain. Set the deployment health check to /api/health with a 90-second timeout. |
| commonpot-migrations | Same database references, separate MIGRATION_PASSWORD for pot_migrator. No repository trigger or public domain. Set restart policy to NEVER. Run once for each schema change. |
| First development bootstrap only | On the job, temporarily reference Postgres PGPASSWORD as BOOTSTRAP_PASSWORD and the web APP_PASSWORD as APP_PASSWORD. Remove both references after verification. |

To repeat the synthetic checks after setup, temporarily restore only the web APP_PASSWORD reference on the development migration job. Leave BOOTSTRAP_PASSWORD unset. Run the job below, confirm the synthetic write, isolation and rollback message, then remove APP_PASSWORD even if verification fails. Without APP_PASSWORD the job runs migrations only.

The private hostname check assumes the database service is named Postgres. Railway resolves this name separately per environment. The app never requires the administrator or migration password. Do not pass an administrator DATABASE_URL to the web service.

## Apply migrations before the application

Use a clean checkout of the exact reviewed revision. Verify the CLI project and environment first. Generate independent random passwords for each login per environment. For an empty development database, set the temporary references above. The bootstrap creates both roles in one transaction. Never run it against an initialized database.

```sh
railway status
job=$(sh db/job/stage.sh)
railway up "$job" --path-as-root --service commonpot-migrations --environment development --detach --json
```

The staging directory contains only the job, migrations and dependency manifests. Track the returned deployment ID with `railway deployment list` and inspect that deployment with `railway logs`. Require a completed migration message and a clean exit. When verifying development, require the synthetic write, isolation and rollback message as well. A queued upload alone is insufficient. Remove BOOTSTRAP_PASSWORD first. Before retrying a partial run, check whether role creation already succeeded. Retain only the migration password and database connection settings on the job for subsequent runs.

## Validate and promote

1. Run the [PR checks](development-workflow.md#automated-checks). Apply backward-compatible migrations before switching web traffic. Verify both the deployed revision and the public /api/health response. Confirm the homepage loads. A readiness probe only checks runtime access to the migrated table.
2. Before release, provision a separate production database and private migration job. Keep bootstrap and synthetic checks disabled on the production job.
3. Verify different service instance IDs, volume IDs, public origins, private references and credentials. Confirm no public database proxy exists. Never copy live financial records or production credentials into development.
4. Follow the [release workflow](development-workflow.md#3-release-to-production). Record the previous healthy deployment ID, migration version and a tested backup. Obtain owner approval for the reviewed release and verify backup restoration before modifying production.
5. On first setup only, create roles using [the initialization script](../db/init.sh) in a private non-interactive administrator session without a TTY. Set PGHOST, PGPORT, POSTGRES_DB and PGPASSWORD for production and supply MIGRATION_PASSWORD and APP_PASSWORD via secret references. Apply compatible migrations via the production job. Confirm migration success.
6. Before the first release, use a private administrator session to place a temporary synthetic marker in the newly migrated production database before it holds user data. Confirm it is visible there and absent through the development connection using the same lookup. Remove it even on failure. Stop if either result is unexpected or inconclusive.
7. Merge the approved release into main only after all checks pass. Verify readiness and a non-destructive smoke check after deployment.

## Rollback

If migrations fail, stop promotion. Inspect the migration journal and resolve the failure before retrying. If readiness fails, retain the previous healthy deployment. For a regression after rollout, select the last compatible successful web deployment in the affected Railway environment and redeploy it. Verify health and reconcile the source via a reviewed revert PR. Avoid destructive schema rollback. Prefer a corrective forward migration. If restoration is necessary, restore the backup into a separate database and verify it before an approved cutover.
