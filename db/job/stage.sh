#!/bin/sh
# Build a private job context without web health checks or local secrets.
set -eu
dir=$(mktemp -d)
cp package.json package-lock.json db/job/Dockerfile "$dir/"
cp -R drizzle "$dir/"
mkdir -p "$dir/db/job"
cp db/invitation.mjs db/invite.mjs db/connection.mjs db/migrate.mjs db/init.sh "$dir/db/"
cp db/job/run.sh db/job/verify.mjs "$dir/db/job/"
echo "$dir"
