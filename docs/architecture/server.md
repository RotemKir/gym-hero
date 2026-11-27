# Architecture - Server

Part of [architecture](../architecture.md). Garmin API facts: [decision 0002](../decisions/0002-garmin-api-findings.md).

## Layers
```mermaid
flowchart LR
    req(["HTTP request"]) --> routes
    subgraph server["server/src"]
        routes["routes<br/>validate with Zod, no logic"]
        services["services<br/>business logic, transactions"]
        repos["repositories<br/>all SQL (Drizzle)"]
        garmin["garmin client<br/>URLs, auth, payload mapping"]
        config["config<br/>.env parsed once"]
    end
    shared["shared/<br/>schemas + pure calcs"]
    pg[("Postgres")]
    gapi[("Garmin API")]

    routes --> services
    services --> repos
    services --> garmin
    repos --> pg
    garmin --> gapi
    routes -.-> shared
    services -.-> shared
    config -. "injected" .-> services
```

- **routes**: HTTP only. Parse and validate input with Zod, call one service, shape the response. No business logic, no SQL.
- **services**: business logic and transactions (sync, session logging, comparisons). Receive dependencies (db, garmin client, clock) as arguments so tests can pass fakes.
- **repositories**: all SQL/Drizzle queries. Nothing outside this layer touches the DB.
- **store ports**: each service states what it needs from storage in `services/<name>-store.ts`, as an interface. `repositories/<name>-db-store.ts` binds the repositories to that port, and `app.ts` wires it. A unit test passes an in-memory fake instead.
- **garmin client**: the only code that knows Garmin URLs, auth and payload shapes. It returns our own `Activity` type; the Garmin payload is mapped in one place and also kept raw in `raw_json`.
- **pure logic** (e1RM, volume, deltas) lives in `shared/` with no I/O, so it is trivially unit-testable and usable by both sides.
- **config**: `.env` is parsed once at startup by a Zod schema; the app fails fast if a value is missing. Nothing else reads `process.env`.

## API conventions
- REST + JSON under `/api`, plural nouns (`/api/exercises`, `/api/users`), actions as sub-resources (`POST /api/users/:userId/sync`). The data of a user lives under the user: `/api/users/:userId/activities` and `/api/users/:userId/sync-runs`. Exercises are shared and stay at `/api/exercises`. An unknown or malformed user id answers 404 `user_not_found` on every route under a user.
- **No version prefix** (`/api/...`, not `/api/v1/...`): the web app is the only client and ships in the same container as the API, and the shared Zod schemas turn a breaking change into a build error. If an external client (script, phone shortcut) is ever added, introduce `/api/v1` before it is written and move the existing routes under it.
- Errors: `{ "error": { "code": "...", "message": "..." } }` with the right status; Zod failures return 400 with field details. A central error handler in `buildApp` gives framework errors the same shape (`invalid_request` for malformed JSON, `payload_too_large` for 413). Any 5xx is logged and answers `internal_error` with a fixed message, because database errors carry the failed SQL.
- No pagination until a list needs it; list endpoints that can grow take `limit`/`offset`.

## API docs
- `GET /api/docs` is the Swagger UI and `GET /api/docs/json` is the OpenAPI 3.1 document. Both are always on, in dev and in Docker.
- `server/src/openapi.ts` builds the document by hand from the Zod schemas in `shared/`, using `z.toJSONSchema`. Routes attach no schema to Fastify, so validation and error shapes are unchanged.
- A new route needs an entry in `openapi.ts` and in the operation list of `openapi.test.ts`. Nothing yet checks that the document matches the registered routes.

## Build info
- The Docker build takes the args `APP_VERSION` and `GIT_COMMIT` and exposes them as environment variables. `npm run compose` sets them from `package.json` and `git rev-parse HEAD`.
- `config.ts` parses them with the defaults `dev` and `unknown`, which native runs keep.
- `GET /api/health` returns `version` and `commit` next to the status fields, and the web footer shows `v<version> (<short commit>)`.

## Garmin sync
```mermaid
sequenceDiagram
    actor U as You
    participant W as Web (React)
    participant R as POST /api/users/:userId/sync
    participant S as Sync service
    participant G as Garmin client
    participant A as Garmin API
    participant D as Postgres

    U->>W: Click "Sync now"
    W->>R: POST /api/users/:userId/sync
    R->>S: run(userId)
    S->>D: read the Garmin key of the user
    S->>G: activityPages(key, since, signal)
    G->>A: POST token (ApiKey) if no valid cached token
    A-->>G: JWT, valid 24 h
    loop each page until empty
        G->>A: GET activities/search?start&limit (Bearer)
        A-->>G: activity list (JSON)
        G-->>S: Activity[] (mapped, plus raw_json)
        S->>D: upsert page by garmin_id
    end
    S->>D: save the run in sync_run
    S-->>R: counts (new, updated)
    R-->>W: 200 sync result
    W-->>U: status shown
```

- Server-side only; the key never reaches the browser. The sync service reads the key of the user from `app_user` and hands it to the Garmin client on each call. The client keeps one token per key. A token is fetched on demand, cached in memory until shortly before expiry, and refetched on 401.
- Sync pages through the activity list with `start`/`limit` (newest first) and stops after the page that reaches back past the last successful run minus seven days. The list is sorted by start time, so the overlap catches activities that Garmin received late. It upserts each page by `(user_id, garmin_id)`, so activities stored before a failure stay stored. The same Garmin activity can be stored for two users. The last successful run that sets the cutoff is the one of the same user. Re-running is always safe.
- A run is saved in `sync_run` only when it ends with a result: success, an error or a timeout. Garmin error messages are fixed text without the key or a token. Anything unexpected is logged and saved as a generic message.
- One run at a time for the whole app: a second `POST /api/users/:userId/sync` while one runs, from any user, answers 409 `sync_in_progress`. `GET /api/users/:userId/sync-runs` returns `isRunning`, the last successful run of that user and the runs of that user, newest first. `isRunning` is true only while that user is the one syncing. Every reply that returns a user carries `syncStatus` (`syncing`, `error`, `synced` or `never`), read from the latest run of the user and from the running sync.
- Removing a user aborts that user's running sync. `DELETE /api/users/:id` calls `SyncService.cancel`, which triggers the abort signal passed to Garmin. The aborted run is not saved, the sync request answers 404 `user_not_found` and the lock is released. Before it saves a run, the sync also checks that the user still exists.
- Settings: `GARMIN_API_BASE_URL` and `GARMIN_REQUEST_TIMEOUT_MS`. The Garmin key is per user, in the database.
- Sync runs on demand ("Sync now") and optionally on server start. No background scheduler in v1.

## Activities
- Every activity route is under `/api/users/:userId`. An activity of another user answers 404 `activity_not_found`, as an unknown id does.
- `GET /api/users/:userId/activities` takes `types` (repeatable), `from`, `to`, `limit` (default 10, at most 200) and `offset`. It answers `{ items, total }`, newest first. `from` and `to` are inclusive and compare against the local start date, not the UTC instant. A `to` before `from` answers 400.
- `GET /api/users/:userId/activities/types` answers the distinct stored types of the user, sorted.
- `GET /api/users/:userId/activities/:id` answers one activity with all its details. An unknown or malformed id answers 404 `activity_not_found`.
- The local start is returned as `yyyy-mm-ddThh:mm:ss` with no zone and is never converted. The schemas and the pure helpers (labels, durations, date range) live in `shared/src/activity.ts`.

## Workout
Decision [0006](../decisions/0006-activity-data-model-and-api.md). An activity's sets and supersets are one resource.
- `GET /api/users/:userId/activities/:id/workout` answers the items in order, each a plain set or a superset with its sets. The `ETag` header is `activity.workout_version`. An unknown activity answers 404.
- `PUT /api/users/:userId/activities/:id/workout` replaces the whole workout and needs `If-Match`. It answers the saved workout with the new `ETag`.
  - 400 for a body that fails the Zod schema.
  - 404 for an unknown activity.
  - 412 when `If-Match` is stale.
  - 422 with a code for a broken rule: `not_strength`, `exercise_not_found`, `superset_too_small`, `superset_value_on_set`, `duplicate_id` or `id_in_other_activity`. Bad set values (both repetitions and time, or a weight without its count) never reach this point, because the body schema answers them with 400.
  - 428 when `If-Match` is missing. It is checked before the body, and after the user and the activity id.
  - The order of checks is the same on every route with an id: the id (404), then the precondition (428), then the body (400).
  - A refused save rolls back the version bump.
- An `If-Match` that is not a version, such as `*`, answers 412.
- The service runs `validateWorkout` from `shared/`. The save bumps the version with a compare on `If-Match`, then replaces the sets and supersets, all in one transaction.
- The client creates the ids of new sets and supersets. The exercise endpoints stay separate.

## Exercises
UC-10. An exercise is only a name, and `name_key` makes it unique without regard to case.
- `GET /api/exercises` answers every exercise A to Z with `setCount`, the number of sets that use it. `GET /api/exercises/:id` answers one, or 404.
- `POST /api/exercises` answers 201 with the new exercise, or 409 `exercise_name_taken`. Bad names answer 400.
- `PATCH /api/exercises/:id` renames. It answers 409 `exercise_name_taken` when another exercise has the name, and 404 for an unknown id. A change of case alone is allowed.
- `DELETE /api/exercises/:id` answers 204. It answers 409 `exercise_in_use` when sets use the exercise, and 404 for an unknown id. The foreign key is `on delete restrict`, so the database refuses it too.
- The service returns a result with a failure code and the route maps it to a status, as the workout does.

## Users
UC-13. A user is a profile with a name and a Garmin key, not a login. The key is stored in `app_user.garmin_key` and never leaves the service layer. Every reply carries `garminKeyMask` (first 14 characters and 12 bullets).
- `GET /api/users` answers the users A to Z. `GET /api/users/:id` answers one, or 404 `user_not_found`.
- `POST /api/users` answers 201, or 409 `user_name_taken`. `PATCH /api/users/:id` takes a name, a key or both. `DELETE /api/users/:id` answers 204.
- `POST /api/users/test-key` takes `{ garminKey }` or `{ userId }` and answers `{ result: "accepted" | "rejected" | "no-answer" }`. It asks Garmin for a token and discards it, with a 10 second timeout. Saving a user or a key never calls Garmin.
- Route messages never repeat a request body, so a typed key is not echoed or logged.

## Testing seams
- Services take injected dependencies; the Garmin client is replaced by a fake that serves the saved samples in `docs/samples/garmin/`.
- Repository and API tests run against a real Postgres (throwaway test database/container), never mocks.
