# UC-10: Manage exercises in settings

Status: draft
Depends on: UC-03

## Actor and goal
As a user, I want a settings page where I can edit the exercise list. I can search, add, remove and rename exercises.

## Trigger
The user opens the settings page from the navigation.

## Main flow
1. The user opens the settings page.
2. The page shows the exercise list, A to Z.
3. The user types in a search field to narrow the list.
4. The user adds a new exercise by name.
5. The user renames an exercise.
6. The user removes an exercise.

## Edge cases
To be defined with the user before development. Open questions:
- **Rename to an existing name.** UC-03 makes names unique without regard to case. Options are to block the rename or to merge the two exercises.
- **Remove an exercise that sets use.** Options are to block it, to remove its sets too, or to keep the sets under a hidden exercise. UC-03 said removal and rename are left to a later use case.
- **Confirmation.** Whether removal asks for confirmation.
- **Name rules.** Reuse the UC-03 rules: trimmed, inner spaces collapsed, at most 60 characters.
- **Where settings live.** A new navigation entry, and whether the page will hold other settings later, such as the Garmin configuration.
- **Empty and no-match states.** What the page shows when there are no exercises or the search matches nothing.
- **Charts.** What the exercise chart in UC-12 shows after an exercise is removed or renamed.

## UI
To be designed in the design session. A sketch is needed.

## Schema
To be decided. Removing an exercise may need a change to the foreign key from sets. Propose it for approval before any migration.

## API
To be defined. `GET /api/exercises` and `POST /api/exercises` exist. Rename and remove endpoints are new.

## Definition of done
- [ ] I can open a settings page that lists all exercises, A to Z.
- [ ] I can search the list by name.
- [ ] I can add an exercise, and a name that already exists is not added twice.
- [ ] I can rename an exercise, and sets that use it show the new name.
- [ ] I can remove an exercise, with the behaviour for exercises in use settled and tested.
- [ ] The empty, loading and no-match states are shown, and a failed request shows the error toast.
- [ ] The page works at phone width and with the keyboard.
- [ ] Full definition of done from `docs/development-rules.md` met.
