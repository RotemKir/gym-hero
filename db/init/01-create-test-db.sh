#!/bin/sh
# Runs automatically on first start of an empty data volume; for an existing volume run `npm run db:create-test`. Idempotent.
set -e
exists=$(psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "SELECT 1 FROM pg_database WHERE datname = 'gym_hero_test'")
[ "$exists" = "1" ] || psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "CREATE DATABASE gym_hero_test"
