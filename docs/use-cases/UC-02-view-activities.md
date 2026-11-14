# UC-02: View activities

Status: done
Depends on: UC-01

## Actor and goal
As a user, I want to see my activities.

## Trigger
The user opens the activities page.

## Main flow
1. The user opens the activities page.
2. The page shows a grid of the latest 10 activities, ordered by date with the newest first.
3. The user filters the grid by date and by activity type.
4. The user moves between pages of 10 to reach older activities.
5. The user chooses an activity.
6. The page shows the details of that activity.
7. The user steps to the previous or next activity, or goes back to the grid.

## Decisions
- There is no search box. The first draft had a search by name and type. The user dropped it, because the type filter covers the type.
- The grid has three columns: date, type and duration.
- The Garmin activity name is not shown anywhere. It is almost always the type in friendlier words, such as "Strength" for `strength_training`. The column stays in the database.
- Paging uses Previous and Next controls with 10 rows per page. Filters apply to all stored activities, not only to the current page.
- The date filter has an optional From date and an optional To date. Both are inclusive and compare against the local start date of the activity. Either can be empty.
- To must be on or after From. The calendar enforces it by disabling the days that would break it. A typed range that breaks it marks both dates and shows the error "To must be on or after From." to their right, and the grid keeps its last result until the range is valid.
- The type filter is a multi-select dropdown with no text input. It lists the types that exist in the stored data. An activity matches when its type is any of the ticked types. No ticked type means all types.
- The filters and page live in the URL query string. The browser Back button from the details page returns to the same filtered view, and a reload keeps it. The Activities navigation entry opens the grid without filters.
- Changing a filter returns to page 1.
- The filter defaults are all types and the last 30 days. From is 30 days before today and To is today, in local time.
- The defaults apply when the URL has no `from` or `to`. The app then writes the dates into the URL, so the link stays stable and a reload keeps the same range.
- Clearing a single date with Clear date leaves it empty, which means no limit on that side. An empty value stays in the URL, so a reload does not bring the default back.
- The Reset filters button restores the defaults. It was called Clear filters in the first draft and is renamed because it no longer clears everything.
- The details are on their own page at `/activities/:id`. The first draft had no Back link. The redesign adds Back, Previous and Next buttons to the title panel, left of Sync.
- Back returns to the grid with the same filters and page. The details URL carries the grid's query string (`types`, `from`, `to`, `page`), so Back and the browser Back button both land on the same view.
- Previous opens the next newer activity and Next the next older one, within the filtered set in the grid order. Previous is disabled on the newest and Next on the oldest. Moving between activities does not change `page`, so Back returns to the page the user started from.
- The buttons depend only on whether a neighbour exists. Previous is the nearest newer activity that matches the filters and Next is the nearest older one. A button is disabled when there is none. This holds whether or not the open activity matches the filters itself, such as with an old link. The server does not check that the activity is in the filtered set.
- Dates use the `dd/mm/yyyy` format with a 24-hour time in the local time of the activity.
- A missing value shows a dash.

## UI
The approved sketch is `docs/use-cases/UC-02-sketch.html`. Git ignores it, and it is deleted in the cleanup step. The decisions below are the durable record.

### Activities page
- A new navigation entry, Activities, replaces Home and sits before Garmin. The root path `/` redirects to `/activities`, so Activities is the default page.
- One panel titled Activities fills the page height. The title, the filters and the pager stay in place and only the grid scrolls inside the panel. The header row of the grid is sticky.
- The filters take three lines: Reset filters, then From and To, then the type dropdown with the chosen types as chips to its right. Each filter has its label on the left of its control. From, To and the type dropdown each have a dropdown button on their right, and share one width.
- The controls and the Reset filters button share one height of 3.25rem (52px) with 24px text. Inputs use a square recessed border with a dither band, and the outer border turns `--accent` on keyboard focus. See `docs/design-brief.md`.
- The selected types show as chips to the right of the type dropdown. With no type ticked, one muted chip shows, "All types".
- The type menu and the calendar are popups with the panel border style.
- The calendar is 24px text, starts the week on Monday and has a weekday header. Today has an outline, the selected day is solid, and the days between From and To are shaded. Disabled days are greyed and struck through. Its Clear date and Today links are 24px.
- The pager shows "Showing 1-10 of N" on the left and Previous and Next on the right. Previous is disabled on the first page and Next on the last.
- Rows open the details on click, and on Enter when focused. A focused row shows a visible focus ring.
- Loading shows "Loading...". Empty results show "No activities found." A failed request shows an error message.
- The scrollbars use the app theme: a pale track with a navy edge and a blue thumb with the button ring. Firefox gets a plain blue scrollbar.

### Details page
- The title panel shows Back, Previous and Next to the left of Sync, in that order. Back reads `<- Back`, Previous reads `< Previous` and Next reads `Next >`. They use the same 20px buttons as Sync, which is now the same size. On a phone they wrap with the other actions. Plain ASCII characters are used because typographic arrows render at a different size in Jersey 25.
- The panel title is the type in readable form, such as "Strength training". There is no separate Type field.
- A grid of fields: date and time, duration, calories, active calories, average heart rate, maximum heart rate, sweat loss, aerobic effect and anaerobic effect.
- The two effect fields show text only, taken from the value 0 to 5: 0 No benefit, 1 Minor, 2 Maintaining, 3 Improving, 4 Highly improving, 5 Overreaching. Decimals round down.
- Below the fields, a "Time in heart-rate zones" section has five columns. Each column has a colour stripe, the zone name, the time and the percentage of the total on the same line. The percentage is muted. On a phone the columns wrap to two per row.
- An unknown id shows an error message.

## Date picker
Spike an existing component at the start of development, in a throwaway branch.
- Candidate: `react-day-picker` (10.x, React 19 compatible, brings `date-fns`). It has keyboard handling, screen-reader labels and disabled ranges.
- Success means it takes the app styling through class names and tokens only, shows `dd/mm/yyyy`, starts on Monday and disables days outside the From and To range, without much CSS.
- If it does, use it and record the reason for the dependency in the PR. If it does not, build a small component in `web/src/ui` with the date logic as pure functions in `shared/` and unit tests.

## Schema
No schema change. The existing `activity` table and its `start_at DESC` index are enough.

## API
- `GET /api/activities` takes `types` (repeatable), `from`, `to`, `limit` and `offset`. It returns the page of activities and the total count of matches, newest first.
- `GET /api/activities/types` returns the distinct types in the data, for the dropdown.
- `GET /api/activities/:id` returns one activity with all its details, and answers 404 for an unknown id. It takes the same `types`, `from` and `to` filters and also returns `previousId` and `nextId`, which are null at the ends of the filtered set. `previousId` is the next newer activity and `nextId` the next older one. Ties on the start time are broken by id, as in the list.

## Edge cases
- No activities stored: the grid shows "No activities found."
- No activity matches the filters: the same message.
- To is before From: see the decision above.
- The page in the URL is beyond the last page: the grid shows the same message and the pager lets the user go back.
- The activity id in the URL is unknown: the details page shows an error message, and Previous and Next are disabled. Back still works.
- The filtered set has one activity: Previous and Next are both disabled.
- Loading shows "Loading..." and a failed request shows an error message, as on the Garmin page.
- A missing metric shows a dash. When the zone times are missing, the zones section shows a dash.

## Definition of done
- [x] I can see activities in the UI, 10 per page, newest first, with date, type and duration.
- [x] I can move to the next and previous pages.
- [x] I can filter activities by type (several at once) and by a From and To date, and To cannot be before From.
- [x] The filters and page are kept in the URL and survive Back and a reload.
- [x] I can open an activity and see its details, with a dash for missing values.
- [x] I can step to the previous and next activity of the filtered set from the details page, with the buttons disabled at the ends, and Back returns to the same filtered page.
- [x] The empty, loading, error and unknown-id states are shown.
- [x] The date picker spike is done and its outcome is recorded in the PR.
- [x] Full definition of done from `docs/development-rules.md` met.
