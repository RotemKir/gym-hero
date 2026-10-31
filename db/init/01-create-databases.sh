#!/bin/sh
# Creates the extra databases next to $POSTGRES_DB: gym_hero_dev for `npm run dev`, gym_hero_test for tests.
# Runs automatically on first start of an empty data volume; for an existing volume run `npm run db:create-databases`. Idempotent.
set -e
for name in gym_hero_dev gym_hero_test; do
  exists=$(psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "SELECT 1 FROM pg_database WHERE datname = '$name'")
  [ "$exists" = "1" ] || psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "CREATE DATABASE $name"
done
