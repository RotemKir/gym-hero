# 0006 - Workout as one resource: GET and PUT over today's tables

Status: accepted (2026-11-11). Confirms the relational choice in [0001](0001-tech-stack.md). Replaces the set and superset endpoints of UC-03 to UC-07.

## Context
UC-08 (reorder sets and supersets) needs a stored order. Designing it raised two questions:
- Should an activity's strength data be one resource that the client reads and writes as a whole?
- Should that data be stored as one document instead of several tables?

Today there are five endpoints for sets and five for supersets. The web page fetches both lists and joins them. The rules of one workout are spread over two services. One rule has a gap: a set update does not check the rounds or time of its superset, and only the web client holds the UC-07 lock. This was found by reading `server/src/services/set-service.ts`, not reproduced.

Migration cost is not a factor. The database may start from scratch.

The use cases and the deferred ideas split clearly:
- **Writes** always touch one activity's strength data.
- **Reads** for the planned analytics run across many activities by exercise. That covers progression charts, previous-session hints, comparisons and a dashboard.

## Decision
- **Storage.** Postgres and today's tables stay. One migration adds two columns:
  - `activity.workout_version`: integer, not null, default 0. It is the version of the activity's workout. Only a workout save bumps it. The Garmin sync never changes it.
  - `activity_set.position`: smallint, not null, with a unique `(activity_id, position)` constraint. It is the display order. A superset shows at the place of its first set.
  - `activity_superset` is unchanged.
- **API.** An activity's sets and supersets form one resource, the workout:
  - `GET /api/activities/:id/workout` returns the items in order, each a plain set or a superset with its sets. The `ETag` is `workout_version`.
  - `PUT /api/activities/:id/workout` with `If-Match` replaces the whole workout. It returns the saved workout and the new `ETag`.
  - A stale `If-Match` answers 412, and a missing one answers 428. A malformed body answers 400. A broken rule answers 422 with a code.
  - The exercise endpoints stay.
- **Rules.**
  - Pure change functions in `shared/` compute the next workout on the client, one per action of UC-03 to UC-08.
  - `validateWorkout` in `shared/` checks the resulting state. The server runs it on every `PUT`.
  - The nested JSON shape makes superset adjacency impossible to break.
- **Save.** One transaction does the following:
  1. Bump `workout_version` with a compare on the `If-Match` value.
  2. Validate the body.
  3. Delete the activity's sets and supersets.
  4. Insert them again with their ids and positions 0 to n-1.
- **Ids.** The client creates the ids of new sets and supersets, so ids stay stable across saves.
- **Name.** The resource and the term are "workout". The Sets tab on the activity page is renamed Workout.
- **Saving on the client.** The page edits a local copy and never waits for a save. There is no Save button and no control is disabled.
  - A change shows at once. If no save is running, the local workout is sent with `PUT`. If one is running, the page notes the change and sends the latest local workout when that save completes.
  - Each change is also written to a draft in `localStorage`, keyed by activity. The draft holds the workout, the `ETag` it was built on (`baseEtag`) and a format number. A confirmed save removes it.
  - A network error keeps the draft and retries with a growing delay.
  - A 412 keeps the draft, loads the server's workout and offers Restore or Discard. A 422 is a bug: the page loads the server's workout and drops the draft.
  - On opening an activity with a draft:
    - When `baseEtag` equals the server's `ETag`, the draft is saved at once.
    - When they differ, the page shows the server's workout and offers Restore or Discard.
    - A draft that fails validation, or that equals the server's workout, is dropped.
  - Storage errors are caught, and the page then works from memory.
- **Scope.** A set keeps one amount, one weight and a number of rounds. Values per round are not planned. Offline logging is not a goal for now.

## Consequences
- Two endpoints replace ten. The web page has one query and sets it from the `PUT` reply.
- Every rule is checked on every save, which closes the gap in set updates.
- Import uses the same `PUT`, so imported data passes the same checks.
- Cross-activity analytics stay plain SQL on `activity_set`.
- Two tabs cannot overwrite each other. The second save fails with 412 and reloads.
- A save rewrites one activity's sets, a few dozen rows at most. Nothing is lost by this, because migrations 0009 and 0010 dropped `created_at` from `activity_set` and `activity_superset`, which a save would have reset.
- The clearing rules run on the client. A client bug surfaces as a 422, not as bad data.
- Error messages name the broken rule, not the action the user took.
- UC-03 to UC-07 keep their behaviour. Their API sections are marked as replaced by this record.
- `docs/architecture/data-model.md`, `server.md`, `web.md` and `docs/terminology.md` are updated. The terminology gains Workout.

## Alternatives considered
- **Fine-grained endpoints, as today, plus a position column:** the smallest change. But the rules stay spread over services, and the client keeps joining two lists.
- **Commands on the workout (move, group and so on):** the server applies each action, and errors name the action. Rejected as too much machinery for one user and one client.
- **New workout, item and set tables:** they make adjacency structural in the database. The nested `PUT` body already guarantees it, so today's tables are enough.
- **A jsonb document per activity:** order and nesting come free. But exercise references lose their foreign key, the database checks go, and every analytics query has to unnest arrays.
- **MongoDB:** the same trade-offs as jsonb, plus a second engine, a new driver in place of Drizzle and new test infrastructure. 0001 already rejected it for the cross-session queries.
- **JSON Patch:** index-based paths break when items move.

## Revisit when
- The analytics are dropped. A jsonb document would then be as good and simpler.
- Saves become large or frequent enough that rewriting rows costs too much. A diff-based save would then replace delete and insert.
- Offline-first logging across devices becomes a goal.
- Another activity type needs user-entered data. It gets its own resource. Data that is only shown can be a validated jsonb column. Data that is queried across activities gets tables.
