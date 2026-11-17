# UC-13: Manage users

Status: done
Depends on: none

## Actor and goal
As the system owner, I want to add and remove users, each with their own Garmin key. This prepares the app to support more than one person. UC-14 links the data to the users.

This is not authentication. There are no passwords and no login. A user is a profile.

## Trigger
The owner opens the users page.

## Main flow
1. The owner opens the users page from the left navigation.
2. The owner adds a user with a name and a Garmin key in the Add popup.
3. The page lists the users with their name and the masked Garmin key, and the search field filters the list by name.
4. The owner opens a user from the list. The user page edits the name and the Garmin key, tests the key and removes the user.

## Decisions
- The Garmin key is stored in the database, in a `garmin_key` column of `app_user`. The UI shows it masked, with only the first 14 characters visible, or half of a short key. The server builds the mask, so the API returns the masked value and never the full key. The key is never logged.
- The owner can replace a Garmin key without removing the user.
- The last user can be removed. The app can run with no users.
- The users page is a new entry in the left navigation.
- Exercises are shared and have no owner.
- Access: any person can use the users page, since there is no authentication. The app stays single-instance and local.
- Until UC-14 is done, sync still reads the key from `.env`, and the users have no effect on the other pages.

- User names are trimmed, with inner spaces collapsed, unique without regard to case, and up to 60 characters. An empty name is rejected.
- The Garmin key can be tested against Garmin. This is new for the user keys, since UC-01 has no connection test. The test is separate from saving. The Test button sits on the user page and in the Add popup. It tests the key typed in the field when there is one, even if it is not saved. On the user page, while the key field is untouched, it tests the saved key. Adding a user and replacing a key never call Garmin, so a key is saved even when Garmin is down or rejects it. The test result never contains the key.
- The owner can change the name of a user, with the same name rules as when adding.
- Removing a user needs a confirm step that names the user. UC-14 adds the number of activities to it.

## Edge cases
Settled with the user:
- **Test call.** The test does only the token exchange from `docs/decisions/0002-garmin-api-findings.md` (`POST .../personal-api-key/token`). The token is discarded. No activity data is read.
- **Test outcomes.** 200 means "Garmin accepted the key". 401 or 403 means "Garmin rejected the key". A network error, a timeout or a 5xx means "Garmin did not answer".
- **Timeout.** The call has a timeout of 10 seconds, so the button never hangs. A timeout counts as "Garmin did not answer".
- **Result display.** The result is plain coloured text, with no status dot. It shows under the key field on the user page and above the buttons in the Add popup. It is not stored and disappears when the page reloads. All three outcomes show there. None of them uses the error toast.
- **Test button state.** While the call runs, the button is disabled and shows a busy state. The result reads "Testing...".
- **Editable key field.** The API returns only the mask, so the key field of the user page shows the mask while it is untouched. Focusing it selects the whole mask, so typing or pasting replaces it. Any edit makes the value a new key. Escape restores the mask. Save key is disabled until the field holds a non-empty new key.
- **Name rules in the UI.** A name that already exists, ignoring case, shows "That name already exists." under the field on the user page and in the Add popup. Save name and Add are disabled while the name is invalid, empty or unchanged.
- **Remove.** The red minus on the user page opens a confirm dialog that names the user. After the removal the app returns to the list.

## UI
Approved sketch: `docs/use-cases/UC-13-sketch.html` (git-ignored, copied for the build session). It follows the entity pattern in `docs/design-brief.md`.
- **Navigation:** a Users entry sits between Exercises and Garmin.
- **List page** (`/users`): one panel that fills the page height, titled "Users". A search field ("Search users") with an Add button on its right, then a table with the columns Name and Garmin key. The key shows the first 14 characters and 12 bullets. A row opens the user page. Empty state: "No users yet. Add the first one." Loading state: "Loading...".
- **Add popup:** opened by the Add button, 40rem wide at most. Fields Name and Garmin key, with the Test button to the right of the key input. Under them the test result line, then Cancel and Add on the right. Add is disabled until both fields are valid.
- **User page** (`/users/:id`): Back in the title panel actions. The panel title row starts with the red minus (Remove user) and the user's name. Under it:
  - Name row: `Name:`, the input and a green check (Save name), then the error line.
  - Garmin key row: `Garmin key:`, the input, a Test button and a green check (Save key).
  - A line for the test result under the key row.
- **Phone:** labels sit above their fields, the search field and Add wrap, and the popup fields stack.

## Schema
Approved:
- New table `app_user`: `id` uuid PK generated by Postgres, `name` text with a unique index on `lower(name)`, `garmin_key` text NOT NULL, `created_at` timestamptz.
- Named checks: name not empty, key not empty.

## API
- `GET /api/users` and `GET /api/users/:id`
- `POST /api/users` with `{ name, garminKey }`
- `PATCH /api/users/:id` with `{ name?, garminKey? }`, at least one field
- `DELETE /api/users/:id`
- `POST /api/users/test-key` with either `{ garminKey }` (typed, unsaved) or `{ userId }` (saved key), exactly one. It returns `{ result: "accepted" | "rejected" | "no-answer" }`.

No response contains the full key. The typed key is never logged.

## Definition of done
- [x] The owner can add a user, rename a user, replace a key and remove a user on the users page.
- [x] The users page shows each Garmin key masked. A Garmin key is never printed, logged, committed or returned in full by the API.
- [x] A duplicate or invalid name is rejected with a clear message.
- [x] The Test button checks the typed key, or the saved key when none is typed, and shows whether Garmin accepted it, rejected it or did not answer. It works without saving first. The call times out after 10 seconds. Adding a user and replacing a key do not call Garmin.
- [x] Tests use a fake Garmin client and never call the real Garmin API.
- [x] The last user can be removed, and the page then shows an empty list.
- [x] The empty, loading and error states are shown, and a failed request shows the error toast.
- [x] The page works at phone width.
- [x] Tests cover the name rules, the mask and that no route returns the full key.
- [x] Full definition of done from `docs/development-rules.md` met.
