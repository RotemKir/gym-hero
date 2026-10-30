# Architecture - Data model and domain rules

Part of [architecture](../architecture.md).

```mermaid
erDiagram
    ACTIVITY ||--o| WORKOUT_SESSION : "linked to (optional)"
    WORKOUT_SESSION ||--|{ BLOCK : contains
    BLOCK ||--|{ BLOCK_EXERCISE : "has 1 or 2"
    EXERCISE ||--o{ BLOCK_EXERCISE : "performed as"
    BLOCK_EXERCISE ||--o{ SET : "one per round"

    ACTIVITY {
        int id PK
        bigint garmin_id UK
        text type "Garmin typeKey"
        timestamptz start_at
        int duration_s
        int avg_hr
        int calories
        jsonb raw_json
    }
    WORKOUT_SESSION {
        int id PK
        int activity_id FK "nullable"
        text workout_label "e.g. Monday functional"
        text notes
    }
    BLOCK {
        int id PK
        int position
        text type "straight or superset"
        int time_limit_s
        int rounds
    }
    BLOCK_EXERCISE {
        int id PK
        int exercise_id FK
        int position
    }
    EXERCISE {
        int id PK
        text name
        text category
        text mode "reps or time"
    }
    SET {
        int id PK
        int round
        numeric weight_kg
        int reps "or duration_s"
        int duration_s
        int set_time_s
        int rest_s
    }
    SYNC_STATE {
        int id PK
        timestamptz last_run_at
        text status
    }
```
The diagram is the intended shape; task 3 is the authority on exact columns.

## Rules
- **Units:** weight in kg, durations in seconds (integers), stored as numbers; formatting happens only in the UI.
- **Time:** all timestamps `timestamptz` (UTC). Garmin gives both GMT and local; store GMT plus the IANA timezone, display in local time.
- **Ids:** surrogate integer/identity primary keys; Garmin's `activityId` is a unique `garmin_id` column used for idempotent upserts.
- **Sets:** every stored set counts as performed; skipped sets are deleted (no done/planned state).
- **Generic activities:** `activity.type` is Garmin's `typeKey`; type-specific data lives in `raw_json` (JSONB) until a feature needs a column. Only strength has relational detail in v1.
- **Garmin placeholder sets** (`totalSets`, `summarizedExerciseSets`) are ignored; sets come only from manual entry.
- **Migrations:** Drizzle migrations generated and committed, forward-only; never edit an applied migration.
