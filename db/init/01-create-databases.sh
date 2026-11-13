#!/bin/sh
# Creates the app role and the databases it owns: $POSTGRES_DB, gym_hero_dev for `npm run dev` and gym_hero_test_1 to gym_hero_test_$TEST_DB_COUNT for tests.
# Each parallel test worker uses its own test database. Keep TEST_DB_COUNT equal to TEST_DATABASE_COUNT in server/test/test-database.ts.
# The app role has LOGIN only. It is no superuser and cannot create roles or databases.
# $POSTGRES_USER is the superuser of the container and is used by this script only.
# Runs automatically on first start of an empty data volume. For an existing volume run `npm run db:create-databases`.
# Idempotent. On an existing volume it also moves the tables of the superuser to the app role.
set -e

TEST_DB_COUNT=4

: "${APP_DB_USER:?set APP_DB_USER}"
: "${APP_DB_PASSWORD:?set APP_DB_PASSWORD}"

admin() {
  psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" "$@"
}

# The statements go through stdin so that psql quotes the name and the password as an identifier and a literal.
admin -v app_user="$APP_DB_USER" -v app_password="$APP_DB_PASSWORD" <<'SQL'
SELECT format('CREATE ROLE %I LOGIN', :'app_user')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = :'app_user') \gexec
SELECT format('ALTER ROLE %I LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD %L', :'app_user', :'app_password') \gexec
SQL

test_dbs=""
for i in $(seq 1 "$TEST_DB_COUNT"); do test_dbs="$test_dbs gym_hero_test_$i"; done

# $test_dbs is unquoted on purpose: it splits into one name per database.
for name in "$POSTGRES_DB" gym_hero_dev $test_dbs; do
  admin -v app_user="$APP_DB_USER" -v name="$name" <<'SQL'
SELECT format('CREATE DATABASE %I OWNER %I', :'name', :'app_user')
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = :'name') \gexec
SELECT format('ALTER DATABASE %I OWNER TO %I', :'name', :'app_user') \gexec
SQL

  # Tables created before the app role existed belong to the superuser. Migrations need to own them.
  # The drizzle schema holds the list of applied migrations.
  psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$name" -v app_user="$APP_DB_USER" <<'SQL'
SELECT format('ALTER SCHEMA %I OWNER TO %I', nspname, :'app_user')
FROM pg_namespace WHERE nspname IN ('public', 'drizzle') \gexec
SELECT format('ALTER %s %I.%I OWNER TO %I',
  CASE c.relkind WHEN 'S' THEN 'SEQUENCE' WHEN 'v' THEN 'VIEW' WHEN 'm' THEN 'MATERIALIZED VIEW' ELSE 'TABLE' END,
  n.nspname, c.relname, :'app_user')
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname IN ('public', 'drizzle') AND c.relkind IN ('r', 'p', 'S', 'v', 'm')
  AND pg_get_userbyid(c.relowner) <> :'app_user'
  AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = c.oid AND d.deptype IN ('a', 'i')) \gexec
SQL
done
