# 0002 - Garmin Personal API findings (task 1 spike)

Status: accepted (2026-10-30). Samples (redacted) in `docs/samples/garmin/`.

## Access
- Personal API key from Garmin Connect web (Settings > Personal API Key). No approval. Shown once; expiry 30/90/180/365 days (Garmin emails ~1 week before).
- `POST https://personal.connectapi.garmin.com/personalapitoken-service/personal-api/personal-api-key/token` with `Authorization: ApiKey <key>`. The response body is the **raw JWT string, not JSON**. Valid 24 h, no refresh token: request a new one when needed (or on a 401).
- Token scopes: CONNECT_READ, PERSONAL_API_FITNESS_READ, ..._NUTRITION_READ, ..._USER_READ, ..._WELLNESS_READ.
- Calls use `Authorization: Bearer <token>` against the same host. The OpenAPI spec is embedded in the JS bundle of the Swagger docs page (the page itself renders client-side).

## Endpoints used
| Purpose | Endpoint |
|---|---|
| List/search | `GET /activitylist-service/activities/search/activities?start=0&limit=99&sortOrder=desc` (default limit 99; more filters in the spec) |
| Summary | `GET /activity-service/activity/{id}` |
| FIT | `GET /download-service/files/activity/{id}` (returns a ZIP containing `<id>_ACTIVITY.fit`) |
| Other | `/wellnessactivity-service/activity/summary/range/{from}/{until}`, wellness endpoints (heart rate, body battery) |

## What a strength activity contains
- The **list** response already carries everything useful: id, name, `activityType.typeKey` (`strength_training`), start local/GMT, duration, calories, avg/max HR, training effect, training load, HR time-in-zone 1-5, `activityUUID`. The detail call adds only min HR and timezone, so sync can use the list alone.
- **Sets are not captured.** The watch records a single placeholder set (`totalSets: 1`, `totalReps` = a few reps, sometimes a guessed `summarizedExerciseSets` such as JUMP_ROPE) for a ~60 min session. Confirmed on 42 strength activities. The set data is useless and must be ignored: sets are entered manually.
- Other types seen: `indoor_cardio` (14), `walking` (3), `running` (1). Same fields apply, so the generic activity model works.
- History: the earliest activity returned was 2026-02-12 (60 activities in one call, `limit=100`); the full depth of history is not yet verified.

## FIT files
Decode cleanly with `@garmin/fitsdk` (0 errors). Contents: session summary, one `set` message (the same placeholder), ~1800 `record` messages with only `timestamp`, `distance`, `heartRate`, plus device/zone info. The only extra over the JSON is the **HR time series** (about one sample per 2 s).

## Decisions
- **FIT is not needed for v1.** Sync from the JSON list. Optional later: store the HR series to show HR per set (needs set start/end times, which we do not log yet).
- Store the full list item as JSONB `raw_json` on `activity`; map `activityId` to `garmin_id` for idempotent upserts.
- Strip owner fields (name, profile images) before storing or committing payloads.
- Key handling: `GARMIN_API_KEY` in git-ignored `.env`; the server fetches a token on demand and caches it until it expires. Show key-expiry as a settings-screen reminder (task 4).
- Sync must handle pagination with `start`/`limit`.

## Open questions
- Rate limits and maximum history depth are undocumented.
