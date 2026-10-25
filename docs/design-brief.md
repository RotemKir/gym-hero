# Gym Hero - Design Brief

Reference draft: `docs/ui-draft.html` (includes a font picker for experimenting).

## Look and feel
- Early handheld RPG pixel style, readable first: tables and charts must stay clear.
- Pixel flavour on chrome only: thick bordered panels with stepped corners, hard drop shadows, square chart markers, grid background.
- No Pokemon terminology or official art in the UI. Visual inspiration only.
- No Hebrew text displayed; Hebrew in plan images is translated to English exercise names on import.

## Palette (Sapphire)
- `--bg` #0f2a4a, `--grid` #143760, `--onbg` #dff0ff
- `--panel` #e8f1fb, `--panel-2` #d9e7f6, `--text` #0b1d33, `--line` #102f55
- `--accent` #2f7fd6, `--accent-d` #1b5aa6, `--onaccent` #ffffff
- `--gold` #f4c542, `--ongold` #352700 (tags, highlights, PR markers)
- `--muted` #4f6a88, `--rule` #c7d7ea, `--chartbg` #f7fbff
- `--good` #1b7f56 (increase), `--bad` #b3261e (decrease)

## Typography
- Headings, labels, nav, tags, buttons, table headers, chart labels: **Jersey 25** (pixel), scale 1.5x relative to the 8-12px base sizes in the draft, letter-spacing 0.08em, word-spacing 0.1em, line-height 1.35.
- Body text, tables, numbers: **Inter** with tabular numerals.

## Components (see draft)
- Dashboard: weekly stats, milestone case (8 slots) with progress bar.
- Session view: blocks (straight sets, superset with time limit and rounds, timed finisher), change vs previous session with up/down markers.
- Progress: per-exercise line chart (flat colours, thick line, square markers).
- Compare sessions: side-by-side metrics table.
- Layout must work at phone width (logging sets at the gym).
