# 0007 - The app connects as a restricted database role

Status: accepted (2026-11-13). Amends [0003](0003-database-connection-config.md).

## Context
`POSTGRES_USER` is the superuser of the Postgres container. The server, the migration runner, `drizzle-kit` and the tests all connected with it. A bug or an injection in the app could then drop databases or read any schema. Review finding DB-003 raised this.

## Decision
- `.env` has two more variables, `APP_DB_USER` and `APP_DB_PASSWORD`. The server, the migrations and the tests connect with them.
- `POSTGRES_USER` and `POSTGRES_PASSWORD` stay in `.env` for the container only. The server no longer reads them.
- `db/init/01-create-databases.sh` creates the app role with `LOGIN`, no `SUPERUSER`, no `CREATEDB` and no `CREATEROLE`. It makes that role the owner of `$POSTGRES_DB`, `gym_hero_dev` and `gym_hero_test_1` to `gym_hero_test_4` (one per parallel test worker).
- The server still migrates on start, so the role needs DDL rights. Owning its databases gives it that and nothing outside them.
- The script is idempotent. On an existing volume it also moves the tables of the superuser, and the `drizzle` schema, to the app role.

## Consequences
- The app role cannot create databases or roles and cannot touch other databases.
- An existing install needs a one-time step: add the two variables to `.env`, run `npm run db:up` to give the container the new variables, then run `npm run db:create-databases`.
- Compose still passes the whole `.env` to the `app` container, so the superuser password is present in its environment. Narrowing that is a separate change.

## Alternatives considered
- **Separate migration role:** the app role would get DML only. The server would then stop migrating on start, which breaks the hands-free `docker compose up`. Rejected for now.
