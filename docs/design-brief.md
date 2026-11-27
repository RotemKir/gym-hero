# Gym Hero - Design Brief

Reference draft: `docs/ui-draft.html`.

## Look and feel
- Early handheld RPG pixel style, readable first: tables and charts must stay clear.
- Pixel flavour on chrome only: thick bordered panels and buttons with stepped corners, grid background. Charts stay plain and readable, see Charts (UC-11).
- No Pokemon terminology or official art in the UI. Visual inspiration only.
- No Hebrew text displayed. Hebrew in plan images is translated to English exercise names on import.
- Streamlined first: the app interrupts the user as little as it can. Actions on a workout take effect at once, with no confirmation dialog, no undo and no action message. The only feedback is the save state. This may change later if lost data becomes a real problem.
- The one exception is removing an exercise (UC-10), which asks for confirmation because it cannot be undone and other pages depend on it.

## Palette (Sapphire)
- `--bg` #0f2a4a, `--grid` #143760, `--onbg` #dff0ff
- `--panel` #e8f1fb, `--panel-2` #d9e7f6, `--text` #0b1d33, `--line` #102f55
- `--accent` #2a72c3, `--accent-d` #1b5aa6, `--onaccent` #ffffff
- `--gold` #f4c542, `--ongold` #352700 (tags, highlights, PR markers)
- `--line-light` #9cc9f5 (middle ring of panel borders and the lip of a button), `--dither-blue` #6fa8e0 (the dither band of an input), `--disabled-lip` #a9b8c9 (the grey lip of a disabled button), `--muted` #4a6584, `--rule` #c7d7ea, `--chartbg` #f7fbff
- `--good` #17704b (increase, success), `--bad` #b3261e (decrease, error)
- `--bad-dark` #4d1411 and `--bad-light` #f1a9a3 (the outer and middle rings of the error toast)
- `--confirm` #2e9e5e (the check of a confirm button). `--good` looked almost black on the pale panel, so this green is lighter.
- `--neutral` #8a8f98 (a run in progress, and the "same" icon of the chart tooltip)
- Chart series colours (UC-11), validated with the `dataviz` skill against `--chartbg`: `--series-blue` #2a78d6, `--series-orange` #eb6834, `--series-magenta` #e87ba4, `--series-aqua` #1baf7a, `--series-yellow` #eda100, `--series-green` #008300, `--series-violet` #6250d6, `--series-red` #e34948

## Typography
- **Jersey 25 for all text**: headings, labels, buttons, navigation, tables, values and messages. Inter is not used.
- Jersey 25 has one weight (400). Never set a bold weight, because the browser fakes it and the text turns heavy. Set `font-synthesis: none` on the body.
- Letter-spacing 0.08em, word-spacing 0.1em, line-height 1.35.
- Numbers use tabular numerals where the font supports them.
- Sizes are tokens, never raw values in components:

| Token | Size | Used for |
|---|---|---|
| `--text-data` | 24px | Labels and values in a status line, table headers and cells, error messages |
| `--text-heading` | 24px | Panel titles |
| `--text-button` | 20px | Other button labels, such as navigation |
| `--text-label` | 18px | Tags and small labels |
| `--text-note` | 17px | The version footer and fine print |
| `--text-wordmark` | 48px | The wordmark |

Controls also use `--control-height` (3.25rem).

## Colour roles
Components use these role tokens. They point at the palette, so a colour change happens in one place.

| Role token | Palette value | Used for |
|---|---|---|
| `--data-value-color` | `--accent-d` | Values in a status line and table cells |
| `--data-label-color` | `--muted` | Labels such as "Last sync:" and table headers |
| `--panel-title-color` | `--accent-d` | Panel titles |
| `--panel-title-rule-color` | `--rule` | The rule under a panel title |
| `--table-header-rule-color` | `--accent-d` | The rule under the table header row |
| `--table-row-rule-color` | `--rule` | The rules between table rows |
| `--status-synced-color` | `--good` | Status dot for a successful run |
| `--status-error-color` | `--bad` | Status dot and text for a failed run |
| `--status-syncing-color` | `--neutral` | Status dot while a run is in progress |
| `--status-idle-color` | `--muted` | Status dot when there is no run yet |
| `--message-error-color` | `--bad` | Error and warning text such as the set error, the workout notice and the filter error |
| `--message-success-color` | `--good` | The save status message |
| `--input-invalid-color` | `--bad` | The inset border of an invalid input |
| `--summary-color` | `--muted` | Secondary text such as a set or superset summary, a key mask and a "Pick a user" prompt |
| `--tab-current-color` | `--accent-d` | Text, underline and focus ring of the current or focused tab |
| `--menu-icon-color` | `--accent-d` | Icon of the item menu and its trigger |
| `--menu-focus-ring-color` | `--accent` | Inset ring of a focused item menu entry |
| `--picker-option-color` | `--accent-d` | The selected option and the "new" option of a picker |
| `--disabled-face-color` | `--rule` | Face of a disabled button |
| `--disabled-text-color` | `--muted` | Text of a disabled button |
| `--button-face-color` | `--panel` | Button face |
| `--button-face-hover-color` | `--panel-2` | Button face on hover |
| `--button-frame-color` | `--accent-d` | Frame of a button |
| `--button-lip-color` | `--line-light` | The lip under a button face |
| `--disabled-frame-color` | `--muted` | Frame of a disabled button |
| `--disabled-lip-color` | `--disabled-lip` | The grey lip under the face of a disabled button or checkbox |
| `--input-dither-color` | `--dither-blue` | The dark squares of the dither band of an input |
| `--button-face-pressed-color` | `--panel-2` | Button face while pressed |
| `--button-face-current-color` | `--accent` | Navigation button for the current page |
| `--button-focus-ring-color` | `--accent` | Frame and lip of a button that has keyboard focus. White vanished against the light panel. |
| `--button-focus-ring-on-accent-color` | `--onaccent` | Frame of a button in the title panel or the navigation bar that has keyboard focus. These sit on the accent colour, so they keep the white ring. |
| `--input-focus-ring-color` | `--accent` | Outer ring of an input or the exercise button that has keyboard focus. White vanished against the light panel. |
| `--zone-1-color` to `--zone-5-color` | `--panel-2`, `--line-light`, `--accent`, `--accent-d`, `--line` | Heart-rate zone stripes, light to dark |
| `--dialog-backdrop-color` | `--bg` | The backdrop behind a modal dialog, at 85% opacity |
| `--dialog-fade-duration` | 0.2s | The fade in and out of a modal dialog and its backdrop |
| `--confirm-glyph-color` | `--confirm` | The pixel check on a confirm button |
| `--toast-ring-outer-color` | `--bad-dark` | Outer ring of the error toast and of its close button |
| `--toast-ring-middle-color` | `--bad-light` | Middle ring of the error toast and of its close button, and the close button hover face |
| `--toast-ring-inner-color` | `--bad` | Inner ring of the error toast and of its close button |
| `--scrollbar-track-color` | `--panel-2` | Scrollbar track |
| `--scrollbar-thumb-color` | `--accent` | Scrollbar thumb, `--accent-d` on hover and `--line` while dragged |

## Brand and layout (decided, see `style-guide.html`)
- Wordmark: plain "Gym Hero" in Jersey 25 at 48px, white on `--accent` with a 3px hard `--line` shadow bottom-right. No drawn logo mark.
- Favicon: white pixel H with the same navy shadow on `--accent`, navy border (`web/public/favicon.svg`, 180px `apple-touch-icon.png`). The SVG hard-codes the hex values because a favicon cannot read CSS variables (the only colours allowed outside `palette.css`).
- Border: three 3px rings with stepped corners, shared by panels and popups. Buttons (see Buttons) and input frames (see Filters, inputs and popups) have their own borders, so neither looks like a panel. The corner shape is the `--stepped-corners` token. There is no drop shadow.
  - Outer ring: `--line`.
  - Middle ring: `--line-light` (#9cc9f5).
  - Inner ring: `--accent-d`, then the body or button face.
- Layout:
  - The title panel comes first and spans the full page width. The wordmark is left-aligned and page actions are right-aligned. The user selector is always last, and the Sync button sits to its left. On the activity details page, Back, Previous and Next sit to the left of Sync in the same group.
  - Below it, a left navigation column (11rem) sits beside the content column. Content panels stack in the content column.
  - Under 700px the navigation becomes a row above the content.
  - The page fills the window with 1rem of padding.
  - Landmarks: the title panel is the page banner, the navigation is a `nav`, the content column is the one `main` and the version line is the footer. Only the content column is inside `main`.
  - The document title names the page: `Activities - Gym Hero` or `<Activity type> - Gym Hero` on a details page. A native dev run adds the `DEV - ` prefix.
- Dates are written `dd/mm/yyyy`, with a 24-hour `hh:mm` time when the time matters. Never "Today" or "Yesterday".

## Buttons
- A button is a pale keycap: a 3px `--button-frame-color` frame with stepped corners, a face and a 6px `--button-lip-color` lip under the face. Buttons use a 20px label and the same padding, including Sync, so a group of buttons has one size. The Reset filters button is the exception, because it matches the 24px inputs beside it.
- Hover: the face turns `--panel-2`.
- Pressed: the whole button moves 3px down, the face turns `--panel-2` and the lip moves to the top edge.
- Focus (keyboard only): the frame and the lip turn `--button-focus-ring-color`, and the frame turns `--onaccent` in the title panel and navigation. An outline cannot be used because the stepped-corner `clip-path` cuts it off.
- Disabled: grey face with a `--disabled-lip-color` lip, a `--disabled-frame-color` frame, muted label, `cursor: not-allowed`, no hover or press effect. While its own action runs (`button-busy`, set through the `isBusy` prop) the cursor is `progress` instead.
- The navigation button of the current page uses `--accent` with a white label.

## Filters, inputs and popups (UC-02)
- The filters take three lines. The first has Reset. The second has From and To, with a range error to their right. The third has the type dropdown with the chosen types as chips to its right. Each label sits on the left of its control. Each line wraps on a phone.
- Inputs, dropdown buttons and the Reset button share one height token, `--control-height` (3.25rem), with 24px text (`--text-data`).
- An input looks recessed so it cannot be mistaken for a panel or button. It has square corners, a 3px `--input-border-color` border, a 3px dither band inside it (a checkerboard of 3px squares in `--input-dither-color` and `--input-face-color`, the `--input-band` token) and a white `--input-face-color` face. The outer ring turns `--input-focus-ring-color` on keyboard focus. An invalid input shows a `--input-invalid-color` inset border and an error message in `--message-error-color`. A date range error marks both date inputs and shows to their right.
- Selected filter values show as chips (`--accent` face, white text, `--text-label`) to the right of the type dropdown.
- Popups, such as the type menu and the calendar, use the panel border style and sit under their input. The popup is a sibling of the input frame, because the frame's clip-path would cut it off.
- **Dropdown buttons:** the From, To and Type fields each have the menu button of the item menu (a square icon button with a down-pointing triangle) on their right. The button toggles the popup. A press on the field itself opens it too. A press on a date input only opens the calendar and never closes it, so a user can fix a digit with it open. From, To and Type share one frame width of 14rem. The type field has no caret in its text.
- **Keyboard:** ArrowDown in a date input opens the calendar and moves focus to the selected day, or to today. Escape closes the popup and puts focus back on the input.
- Calendar: 24px text, week starts on Monday, today has an outline, the selected day is `--accent` with white text, days between From and To are `--panel-2`, and disabled days are `--rule` and struck through. The Clear date and Today links use `--text-heading`.

## Activity details navigation (UC-02)
- Back, Previous and Next are normal buttons in the title panel actions, to the left of Sync, in that order. They show only on the details page.
- Back reads `<- Back` and returns to the grid with its filters and page. Previous reads `< Previous` and Next reads `Next >`. Use the ASCII `<` and `>` for all three, because typographic arrows render at a different size in Jersey 25.
- Previous and Next follow the grid order, newest first. Previous opens the next newer activity and Next the next older one. Previous is disabled on the newest and Next on the oldest, with the disabled button style.
- On a phone the group wraps with the other title panel actions.

## Tabs and the sets list (UC-03)
- **Title row:** on a page with tabs, the panel title, a vertical divider and the tabs sit on one row with a `--rule` line under it. The divider is a 3px `--rule` bar. On a phone the divider is hidden and the tabs wrap under the title.
- **Tabs:** plain text in `--text-data`, `--muted` by default. The current tab is `--accent-d` with a 3px underline of the same colour, drawn over the row's rule. Hover turns a tab `--accent-d`. Keyboard focus shows a 3px `--accent-d` outline inside the tab. There are no button faces.
- **Page fill:** the panel fills the window height. The title row stays in place and only the content under it scrolls, with the themed scrollbar.
- **Exercise picker:** a button in the input frame, with a caret on its right. It shows the value, or a prompt in `--data-label-color` when empty. It opens a modal dialog, because an inline dropdown is too cramped for a long list and for a phone.
- **Picker dialog:** a panel, 36rem wide at most and 34rem tall at most, centred horizontally and 6vh from the top. A backdrop in `--dialog-backdrop-color` at 85% opacity covers the page. The panel holds a title row (the panel title only, because Cancel closes the popup), a search field in the input frame, then the scrolling list with the themed scrollbar. The height is fixed, so the dialog does not change size while the list is filtered. The dialog and its backdrop fade in and out over `--dialog-fade-duration` (0.2s). The dialog stays on screen until the fade out ends, and it ignores input meanwhile.
- **Picker rows:** a matching row is plain text, the current choice has a `>` before it, the row under the cursor or arrow key is `--panel-2`, and an Add button sits to the right of the search field (UC-10).
- **Value field:** where an exercise picker sits inside a list row, it shows as plain text in `--data-value-color`. The frame and the field face appear on hover and on keyboard focus, and the text colour does not change. The outer ring turns `--input-focus-ring-color` on focus. On a device without hover the frame is always visible. The caret was removed in UC-04.
- **Row panels:** a list of editable items is a vertical stack of small panels, each with the three-ring border, a `--chartbg` face and 0.75rem between them.
- **Empty row panel:** the last panel of such a list is empty and ready for the next item. It has a `--panel-2` face, and its field always shows the frame.
- **Touch target:** `--touch-target` is 2.25rem, and 2.75rem when the pointer is coarse (a finger). It sizes the icon buttons, the select checkboxes, their blank slots and the calendar buttons. The glyph keeps its size and only the rings grow.
- **Icon button:** a square button of `--touch-target` with the button frame and lip and a pixel glyph, drawn as whole-pixel rectangles so it stays sharp. The face is 24px wide, so a glyph must fit in about 20px. The red (`--bad`) minus is a bar 14px wide. It needs an accessible name and a tooltip, because it has no text. UC-08 replaced the remove button of a set row with the item menu, so the minus now appears only in the menu and as the cancel button of a superset in edit mode.
- **Status message:** a short `--good` message in `--text-label` at the right end of the tab row (Details and Workout) on the activity page. It is announced as a status and shows the state of the save, never the action.
  - "Saving..." shows for at least 0.7 s, so a fast save does not flash.
  - "Saved" follows it and fades out after about two seconds.
  - "Not saved, retrying" in `--bad` stays until a save works.
  - Each message fades in over 0.3 s, and "Saving..." fades out over 0.3 s before the next one appears.
  - Decision 0006 moved the message here from the empty row panel and dropped the action messages such as Removed and Grouped.
- **Draft notice:** shown above the list when a draft is found after the workout changed elsewhere. It reads "Unsaved changes from dd/mm/yyyy hh:mm were found. Restore them or discard them." in `--bad` and `--text-label`, with plain Restore and Discard buttons at the right. The list below is dimmed to half opacity and read only until one is chosen.
- **Tab label:** the tab is "Workout" with no count.

## Set popup and values (UC-04)
- **Exercise name:** as wide as its text, with no caret. The name is `--text-data` in `--data-value-color`. The summary follows it in `--text-label` and `--muted`, on the same baseline, with 0.75rem between them. In a set row it is plain text and the set popup opens from the Edit set item of the menu (UC-08). The name reads "Set #N - name", with N the running number of the set.
- **Sets share panels:** a run of plain sets sits in one panel, and a superset is one panel with a `--panel-2` header band (3px `--accent-d` rule under it) above its sets. Rows are separated by a 2px `--rule` line. A ticked row has a `--line-light` face. Classes: `set-group`, `set-group-rows`, `set-row`, `set-row-ticked`.
- **Add a set:** a normal button (see Buttons) at the top left of the workout panel, above the list. It stays in view while the list scrolls.
- **Row text alignment:** the set name and the superset title sit on the bottom edge of the buttons in their row, above the button lip.
- **Set popup:** the picker dialog widened to 60rem at most (UC-07), with two columns. The left column is the search field and the exercise list. The right column is as wide as its content, so it sits against the right padding, with a `--rule` bar on its left, and holds Rounds, Reps, Time (s), Weight (kg) and Weights from top to bottom (UC-05). A label sits on the left of its input, in `--text-data` and `--data-label-color`, in a slot 9.5rem wide. The label size matches the Name label of the exercise page. The slot fits the longest label.
- **Pill toggle (UC-05):** a two-state switch with "1" and "2" labels, inside the input frame and as wide as a number input. The knob is an `--accent` half that slides over 0.15s, and the label on it is `--onaccent`. The other label is `--data-label-color`. When disabled the face is `--panel-2` and the knob is `--rule`.
- **Number input:** the input frame, 5rem wide, with right-aligned text. An invalid input shows the `--bad` inset border.
- **Dialog buttons:** Cancel and Save are plain buttons of one style. There is no Close button. A keyboard-focused button gets the light-blue ring (see the focus tokens).
- On a phone the popup columns stack and the fields wrap in a row.

## Supersets (UC-06)
- **Set row:** from the left, the menu button (UC-08), the select checkbox, "Set #N - name" and the summary.
- **Select checkbox:** a small keycap of `--touch-target`, styled like a button: a `--button-frame-color` frame, a `--button-face-color` face and a `--button-lip-color` lip, with no tick until it is checked. Hover turns the face `--button-face-hover-color`. A press sinks it onto its lip. Checked shows the green check of the confirm button (`--confirm-glyph-color`). Keyboard focus turns the frame and lip `--input-focus-ring-color`. A disabled box has a `--disabled-face-color` face, a `--disabled-frame-color` frame and a `--disabled-lip-color` lip. A ticked set's row has a `--line-light` face.
- **Superset panel:** the regular panel border with a `--panel-2` face. A header sits above the sets, which stack with 0.6rem between them. There is no gold or other special border, also in edit mode.
- **Header:** the menu button on the left (UC-08), lined up with the menu buttons of the sets inside, then the text "Superset" in `--text-data` and `--data-value-color`. The summary follows it in `--text-label` and `--muted` (UC-07).
- **Header buttons:** in edit mode the menu button gives way to a red minus (cancel) and a green check (confirm, disabled until two sets are inside). The menu buttons of all sets are disabled while sets are selected. The dots are three 4px squares and now appear only as the icon of the Edit items in the menu.
- **Glyph size:** the minus is 14px wide and 4px tall. The check is 16px wide and 14px tall. The dots are 16px wide and 4px tall.
- **Disabled icon button:** 35% opaque as a whole, with the grey lip of a disabled button, and no hover change, `cursor: not-allowed`.

## Superset rounds and time (UC-07)
- **Superset number:** the title reads "Superset #1", "Superset #2", counting supersets only.
- **Header text:** "Superset" and its summary are plain text. UC-08 moved the popup to the Edit superset item of the menu, so there is no hover frame.
- **Summary format:** sets and supersets share it: "3 rounds x 10 reps", "3 rounds x 45 s", "360 s", "3 rounds". A superset's time is for the whole block.
- **Empty summary:** a set with no values shows "Enter set data" and a superset shows "Enter superset data", both in `--muted` and `--text-label`.
- **Superset popup:** the picker dialog style, 30rem wide at most, with no list column. The Rounds and Time (s) fields sit side by side in one row and wrap on a phone. Cancel and Save sit at the bottom.
- **Locked field:** in the set popup a disabled input shows the superset's value and nothing explains it. A disabled input has a `--panel-2` face and `--muted` text. The set popup is 60rem wide at most, with a fields column as wide as its content.

## Item menu (UC-08)
- **Menu button:** a square icon button of `--touch-target` with a small filled down-pointing triangle, 12px wide in `--accent-d`. It sits on the left of every set row and superset header. The empty panel keeps a blank slot there. It has the name "Actions for set N" or "Actions for superset N", `aria-haspopup="menu"` and `aria-expanded` while open.
- **Menu:** a popup in the panel border style, at least 15rem wide, under the button, or above it when there is no room. It is a sibling of the rows, because their clip-path would cut it off.
- **Instant actions:** Remove set and Ungroup superset run at once. There is no confirmation and no undo, by choice (see Look and feel). The set values, or the superset rounds and time, are lost.
- **Items:** a set has Edit set, Move up, Move down and Remove set. A superset has Edit superset, Change sets, Move up, Move down and Ungroup superset.
- **Item look:** an icon in a 1.5rem slot, then the label in `--text-data`. Edit items use the pixel dots in `--accent-d`. Change sets uses a pixel plus in `--accent-d`. Move items use a pixel chevron in `--accent-d`, pointing up or down. Remove and Ungroup use the red minus.
- **Item states:** hover and keyboard focus give a `--panel-2` face. Focus also shows a 3px `--accent` inset ring. A disabled item is 40% opaque with `cursor: not-allowed`.
- **Keyboard:** Enter or Space opens the menu and focuses the first enabled item. Up and Down arrows move between items. Escape or Tab closes it and returns focus to the button.
- **Edit mode:** a superset in edit mode shows the cancel and confirm buttons in place of the menu button, and the menu buttons of the sets are disabled.

## Error toast (UC-09)
- **When:** any failed request shows a toast, a mutation or a load. Pages have no inline error line for a failed load. The Workout autosave keeps "Not saved, retrying" for a retryable failure and raises no toast for it. A save the server refuses raises the toast, because the draft is dropped. Background polls raise none.
- **Look:** a panel with the three-ring stepped border in red shades (`--toast-ring-*-color`), a `--panel` face and the message in `--bad` and `--text-data`. The close button is on the right.
- **Close button:** an icon button of `--touch-target` with the red minus glyph (14px wide, 4px tall) and a red frame (`--toast-ring-outer-color`) and lip (`--toast-ring-middle-color`). It has the name "Close error message". Hover turns the face `--button-face-hover-color`, as on any button. Keyboard focus turns the frame `--button-focus-ring-color`.
- **Position:** fixed at the bottom of the window with 1rem of margin. On a wide screen it sits at the right and is 26rem wide at most. Under 700px it spans the width.
- **Behaviour:** one toast at a time, a new error replaces the old one. It stays until closed with the button or Escape. It fades in and out over 0.2 s, rising 0.75rem. It has `role="alert"`, never takes focus and has no Retry button.
- **Wording:** one fixed message per kind of failure, never the raw server text:
  - Network error: "Cannot reach the server. Check that it is running."
  - 5xx: "The server had a problem. Try again."
  - 409 or 412: "This changed elsewhere. Reload the page and try again."
  - Other 4xx: "The server did not accept the request."
  - Anything else: "Something went wrong. Try again."

## Exercises (UC-10)
- **List page:** one panel. The title is "Exercises". Under it a search field in the input frame with a normal Add button on its right, then a data table with a sticky header and the themed scrollbar. The Sets column is right-aligned.
- **Add button:** disabled when the search field is empty or a name matches an existing exercise, ignoring case.
- **Row:** the whole row opens the exercise. Hover gives a `--panel-2` face. Keyboard focus draws a 3px `--accent` bar at the top and bottom of the row, and at the outer edge of the first and last cell.
- **Exercise page:** Back (`<- Back`) sits in the title panel actions, left of Sync. The first panel's title row starts with the Remove icon button (red minus, 14px wide, named "Remove exercise"), then the exercise name as the panel title. The icon is disabled, as any disabled icon button, while sets use the exercise.
- **Name row:** a `Name:` label in `--data-label-color` (`--text-data`, 6rem wide slot), the input and a Save icon button (green check, named "Save name"). Save is disabled until the name is valid and changed. An invalid name shows the `--bad` inset border and "That name already exists." below the field in `--bad` and `--text-label`.
- **Used in:** a label and a value in `--data-value-color`: "No sets", "1 set" or "N sets".
- **Page height:** the exercise page is one panel that fills the page height, like the list page.
- **Remove dialog:** the picker dialog style, 30rem wide at most, titled "Remove exercise". It asks `Remove "<name>"? This cannot be undone.` with Cancel and Remove buttons at the bottom right.
- On a phone the label sits above the field.

## Entity pages: table with search, then an editable details page
Exercises (UC-10) and Users (UC-13) share one pattern. Any new entity that the user manages should follow it.
- **Two pages:** a list page at `/<entities>` and a details page at `/<entities>/:id`. The list is read only. All editing happens on the details page. The list never has inline edit controls.
- **List page:** one panel that fills the page height. The title is the plural name. Under it a search field in the input frame, with an Add button on its right. Under that a data table with a sticky header and the themed scrollbar. The search field filters the rows as the user types. Numeric columns are right-aligned. Empty state "No <entities> yet. Add the first one." and loading state "Loading...".
- **Add:** a name-only entity adds from the search field, and the Add button is disabled while the text is empty or matches an existing name. An entity with more fields opens an Add popup (picker dialog style) from the Add button, with Cancel and Add at the bottom right. Add is disabled until every field is valid. A new entity opens its details page after it is added.
- **Row:** the whole row opens the entity. It has `tabindex="0"`, and Enter or Space opens it. Hover gives a `--panel-2` face. Up and Down move between rows.
- **Details page:** Back (`<- Back`) sits in the title panel actions, left of Sync. The panel fills the page height. Its title row starts with the Remove icon button (red minus, named "Remove <entity>"), then the entity name as the panel title.
- **Editable fields:** each field is a row with a label, the input and its own Save icon button (green check, named "Save <field>"). Save is disabled until the value is valid and changed. Enter saves and Escape restores the saved value. A field saves on its own, so one invalid field never blocks another. An invalid value shows the `--bad` inset border and a message below the field. The message keeps its height, so the rows below never move.
- **Remove:** a confirm dialog (picker dialog style, 30rem wide at most) titled "Remove <entity>". It asks `Remove "<name>"? This cannot be undone.` with Cancel and Remove at the bottom right. Cancel has focus. After the removal the app returns to the list. The Remove icon is disabled while other data uses the entity, when the entity must be kept (UC-10).
- **Read-only values:** a label and a value in `--data-value-color`, such as "Used in:".
- **Phone:** the label sits above its field, and the search field and Add wrap.

## Users (UC-13)
- **List:** the pattern above, with the columns Name and Garmin key. The key shows its first 14 characters in `--data-value-color` followed by 12 bullets in `--muted`. The search field filters by name. Add opens the Add popup.
- **Add popup:** `user-dialog`, 40rem wide at most. The rows are `Name:` and `Garmin key:` in a 9rem label slot, with the Test button to the right of the key input. Under them is the test result line, then Cancel and Add on the right.
- **User page:** the rows are `Name:` with Save name, and `Garmin key:` with a Test button and Save key. A line under the key row shows the test result.
- **Garmin key field:** an untouched field shows the mask, because the API never returns the full key. Focus selects the whole mask. Any edit makes the value a new key. Escape restores the mask. Save key is disabled until the field holds a non-empty new key.
- **Test result:** plain text in `--text-data`, with no status dot and no toast. "Testing..." is `--muted`, "Garmin accepted the key" is `--good`, and "Garmin rejected the key" and "Garmin did not answer" are `--message-error-color`. It is not stored. The Test button is disabled while the call runs. A test needs a typed key, or on the user page an untouched field, which tests the saved key.
- **Navigation:** Users is the last entry of the left navigation. The document title is `Users - Gym Hero`, and a user page uses `<name> - Gym Hero`.

## Garmin status and runs on the user page (UC-16)
- **User page:** three panels in the content column. The first holds the title row, the Name row and the Garmin key row (UC-13). The second holds the status bar. The third is titled "Sync runs", fills the page height and scrolls its table. The status panel has no title.
- **Status bar:** the one-line form of UC-01. The fields are `Status:` with text and a dot, `Last sync:` and `Last result:`. The latest error sits under the bar in `--bad`. A user who never synced shows "Never synced", "Never" and "-".
- **Runs table:** the columns Started, Duration, Status, New and Updated, newest first. Empty state "No sync runs yet."
- **Users list:** a narrow first column with no visible title holds a status dot, so the Name header lines up with the names. The dot colours are those of Status. Each dot has hidden text with the status for screen readers, and the column header has the hidden text "Garmin status". The dot sits in a `status-indicator` (a flex container), because a bare inline dot has no size.
- **Sync button and selector:** both stay in the title panel. Sync acts on the picked user, which may differ from the user whose page is open.
- **Navigation:** the Garmin entry and the `/garmin` page are gone.

## User selector (UC-14)
- **Place:** the last item of the title panel actions, to the right of Sync. It has no label.
- **Form:** a dropdown field like the type filter, with the menu button on its right. The field shows the picked user's name, or "Pick a user" in `--muted` when none is picked. The menu lists the users, with the current one marked by `>` as in the picker rows. There is no row to clear the choice. A person returns to no user only when the picked user is removed. With no users the menu reads "No users yet."
- **Sync:** disabled, with no message, when no user is picked.
- **No user picked:** the activities and charts views show the empty state "No user picked. Pick a user in the title panel."
- **Phone:** the selector wraps with the other title panel actions.

## Charts (UC-11)
- **Page:** Charts sits between Activities and Exercises in the navigation. One panel fills the page height. The filters stay in place and the chart scrolls under them when the window is short.
- **Filters:** three lines. Reset filters, the type dropdown and its chips. Then From and To. Then the metric checkboxes. The type and date filters are those of the activities page.
- **Metric picker:** a grid of select checkboxes, with columns of at least 20rem. Each option shows its line key and its name. There is no label.
- **Chart box:** a `--chartbg` face with a 3px `--rule` border, at least 18rem tall. Grid lines are 2px `--rule` at 25, 50, 75 and 100%, and the baseline is `--muted`. The y axis has no numbers, only High and Low in `--muted`, because each line is scaled from its lowest to its highest value. The x axis runs from the first to the last activity with a 16px inset, and its labels are `dd/mm` in `--muted` and `--text-note`.
- **Series:** one fixed colour and one fixed marker shape per metric, so a metric never changes when others are switched. Lines are 2px with rounded joins. Markers are 9px with a 2px `--chartbg` ring, and 13px at the cursor. A missing value leaves a gap in the line.
  - The shape is the second cue next to the colour. No set of four of the eight colours passes the all-pairs floor of the `dataviz` validator, so the shape is required.
  - Aqua, yellow and magenta are below 3:1 against `--chartbg`. The tooltip with the names and values is the visible label for them.
- **Series order:** Duration blue and circle, Calories orange and square, Active calories magenta and diamond, Average heart rate aqua and triangle up, Maximum heart rate yellow and triangle down, Sweat loss green and plus, Aerobic effect violet and cross, Anaerobic effect red and hexagon. The colour role tokens `--metric-<name>-color` point at the `--series-*` palette colours.
- **Cursor:** a 2px `--muted` vertical line that snaps to the nearest activity, with the markers of that activity enlarged. The chart box takes keyboard focus with a 3px `--accent-d` outline.
- **Tooltip:** a panel with the three-ring border, at least 15rem wide, 0.5rem from the top of the chart box and beside the cursor. It never takes pointer events. The header has the date and time in `--data-value-color` and the type in `--data-label-color`. Under it a table has the line key, the name (`--text-label`, `--data-label-color`), the value (`--text-label`, `--text`, right-aligned) and a 14px change icon.
- **Change icon:** a pixel triangle up in `--confirm` for higher, a triangle down in `--bad` for lower and a minus in `--neutral` for the same or for the first of its type, against the previous activity of the same type. It marks direction, not good or bad.

## Scrollbar
- Scrollable areas use a themed scrollbar, 18px wide. The track is `--scrollbar-track-color` with a `--line` edge. The thumb is `--scrollbar-thumb-color` with a `--line` border and a `--line-light` inner ring.
- Only WebKit browsers draw this. Firefox gets `scrollbar-color` with the same two colours.

## Scrolling panels
- A page with a long list uses one panel that fills the page height. The title, filters and pager stay in place and only the list scrolls. The table header row is sticky.

## Heart-rate zones
- The zones appear as five columns, one per zone. Each has a stripe in the zone colour, the zone name in `--data-label-color`, then the time in `--data-value-color` and the percentage of the total in `--data-label-color` on the same line.
- On a phone the columns wrap to two per row.

## Training effect
- Aerobic and anaerobic effect are shown as text only: No benefit, Minor, Maintaining, Improving, Highly improving or Overreaching. There are no bars or numbers.

## Status
- Status is plain text followed by a filled circle on its right, never a coloured tag.
- Circle colours: grey while running, green when synced, red on error. Before the first run it is `--muted`.
- An error message sits at the bottom of the panel that owns the status, in `--bad`.

## Class names
Every element has a descriptive kebab-case class, so a style can be found by what it is. Use these names in the web app.

| Element | Class | Notes |
|---|---|---|
| Panel | `panel`, with `panel-ring-middle`, `panel-ring-inner`, `panel-body` | Three rings and the body |
| Title panel | `title-panel`, with `title-panel-actions` | Wordmark left, actions right |
| Panel title | `panel-title` | Carries the rule under it |
| Page grid | `page-layout`, `page-content` | Navigation plus content |
| Side navigation | `side-nav`, `side-nav-item`, `side-nav-item-current` | |
| Button | `button`, `button-ring-middle`, `button-ring-inner`, `button-face` | `button` is the frame. The two ring spans only keep the markup, and `button-face` carries the lip |
| Button variants | `button-current`, `button-busy` | `button-busy` is set while the action of the button runs |
| Status bar | `status-bar` | The status fields on one line, without a title |
| Status field | `status-field`, `status-field-label`, `status-field-value` | |
| Status indicator | `status-indicator`, `status-dot` | Dot modifiers: `status-dot-synced`, `status-dot-error`, `status-dot-syncing`, `status-dot-idle` |
| Error message | `error-message` | |
| Data table | `data-table`, `data-table-header-row`, `data-table-header-cell`, `data-table-row`, `data-table-cell` | Numeric columns add `data-table-cell-number` |
| Empty state | `empty-state` | |
| Hidden text | `visually-hidden` | Text for screen readers only, such as the Garmin status header cell of the users list |
| Filter bar | `filter-bar`, `filter-field`, `filter-label`, `filter-input`, `filter-reset`, `filter-chips-row`, `filter-chip`, `filter-error` | |
| Input frame | `input-ring`, `input-ring-middle`, `input-ring-inner` | Square frame, dither band and face |
| Text input | `text-input` | The field inside the frame. `filter-input`, `picker-search-input` and `set-field-input` extend it and set only their width, alignment and cursor |
| Popup | `popup`, `popup-ring-middle`, `popup-ring-inner` | Wraps `type-menu` or `date-picker` |
| Calendar | `date-picker`, `date-picker-day`, `date-picker-day-selected`, `date-picker-day-today`, `date-picker-day-range` | Also `date-picker-nav`, `date-picker-link` |
| Scrolling area | `grid-scroll`, `details-scroll` | |
| Pager | `pager`, `pager-info`, `pager-buttons` | |
| Details | `details-grid`, `details-field`, `zone-columns`, `zone-column` | |
| Details navigation | `button` in `title-panel-actions` | Back, Previous and Next; no extra class |
| Title row and tabs | `title-row`, `title-divider`, `tabs`, `tab` | Current tab has `aria-selected="true"` |
| Picker dialog | `picker-dialog`, `picker-head`, `picker-search`, `picker-search-input`, `picker-results`, `picker-list`, `picker-option`, `picker-option-active`, `picker-option-new` | A native `dialog` that wraps a `panel` |
| Sets | `set-list`, `set-add-bar`, `set-scroll` | `set-list` holds the group panels. `set-add-bar` holds the Add a set button above the scrolling list |
| Set exercise button | `set-exercise`, `set-exercise-name`, `set-exercise-summary` | Opens the set popup. "Add a set" is a plain `button`. |
| Set popup | `set-dialog`, `set-dialog-main`, `set-dialog-list`, `set-dialog-fields`, `set-field`, `set-field-label`, `set-dialog-actions` | Built on `picker-dialog`. Number inputs reuse the `input-ring` frame. |
| Pill toggle | `pill`, `pill-knob`, `pill-label` | A `button` with `role="switch"` inside `input-ring` |
| Icon button | `icon-button` | Square, with a `pixel-icon` glyph. Modifiers `icon-button-confirm` and `icon-button-menu` set the glyph colour. |
| Item menu | `icon-button-menu`, `item-menu`, `item-menu-list`, `item-menu-item`, `item-menu-icon` | UC-08. The menu button is an icon button. The menu is a `popup`. The modifier `item-menu-item-remove` colours Remove and Ungroup, and a disabled item uses `:disabled`. |
| Select checkbox | `select-check`, `set-check-slot` | The checkbox of a set in a superset is disabled. The slot is the blank space in the empty row |
| Plain text name | `set-exercise-static` | UC-08. Modifier of `set-exercise` that removes the frame and the hover. |
| Superset | `superset`, `superset-draft`, `superset-head`, `superset-name`, `superset-summary`, `superset-sets` | `superset-draft` marks edit mode |
| Superset popup | `superset-dialog`, `superset-dialog-fields` | Built on `picker-dialog`. Fields reuse `set-field`. |
| Empty summary | `summary-placeholder` | Muted text on `set-exercise-summary` and `superset-summary` |
| Status message | `status-message` | At the right end of the tab row. `status-message-saving`, `status-message-saved`, `status-message-warn` and `status-message-leaving` are the states. |
| Draft notice | `workout-notice` | Above the workout list. `set-list-dimmed` dims the list while it is open. |
| Error toast | `toast`, `toast-ring-middle`, `toast-ring-inner`, `toast-body`, `toast-message`, `toast-close` | UC-09. `toast` is the outer ring. The close button is an `icon-button`. |
| Exercises | `exercise-search`, `exercise-table`, `exercise-detail`, `exercise-name-row`, `exercise-charts-placeholder` | UC-10. The table reuses `data-table`. Its rows are `LinkRow`s (`data-table-row-link`). |
| Charts | `chart-scroll`, `metric-bar`, `metric-list`, `metric-option`, `metric-key`, `chart-box`, `chart-svg`, `chart-grid`, `chart-base`, `chart-line`, `chart-mark`, `chart-cursor`, `chart-tip` | UC-11. `metric-option` is a label with a `select-check`. `chart-tip` is a panel. |
| Chart tooltip | `tip-table`, `tip-change`, `tip-change-up`, `tip-change-down`, `tip-change-same`, `tip-change-slot` | UC-11. The change icon column. |
| Users | `user-table`, `user-row`, `user-label`, `user-input`, `user-error`, `user-key-mask`, `user-test-result`, `user-test-result-testing`, `user-test-result-accepted`, `user-test-result-rejected`, `user-test-result-no-answer`, `user-test-line`, `user-dialog`, `user-dialog-field`, `user-dialog-actions` | UC-13. The list reuses `exercise-search`, `data-table` and `LinkRow`. The user page reuses `exercise-title-row` and `exercise-detail-title`. The names are provisional until the build. |
| Footer | `build-info` | Already exists |

## Components (see draft)
- Dashboard: weekly stats, milestone case (8 slots) with progress bar.
- Session view: blocks (straight sets, superset with time limit and rounds, timed finisher), change vs previous session with up/down markers.
- Progress: per-exercise line chart in the style of Charts (UC-11).
- Compare sessions: side-by-side metrics table.
- User page Garmin sections: a status bar with three fields and a runs table (UC-01, moved by UC-16).
- Layout must work at phone width (logging sets at the gym).
