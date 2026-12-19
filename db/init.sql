-- One-time provisioning for an empty local Docker volume.
\getenv migration_password MIGRATION_PASSWORD
\getenv app_password APP_PASSWORD
CREATE ROLE pot_migrator LOGIN PASSWORD :'migration_password';
CREATE ROLE pot_app LOGIN PASSWORD :'app_password';
GRANT CREATE ON DATABASE commonpot TO pot_migrator;
