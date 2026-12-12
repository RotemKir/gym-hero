---
name: fix-review
description: Work through the open findings of a /review report one at a time. Present each finding, then ignore it or fix, verify and commit it. Archive the report when done and ship the fixes.
---

# Handle review findings

Walks through the newest review under `docs/local/reviews/`. One finding at a time, the user decides, you act. Follow `CLAUDE.md` and `docs/development-rules.md` for every code change. Never commit on `main`. Never read or print `.env` values or Garmin tokens.

Do not tick `docs/plan.md` or use case boxes here. Do not bump the version here. The `release` skill does that.

## Approval rule
- Every finding goes through steps 3 and 4 in full, every time. This includes the second, third and later findings in the same session.
- Only an answer to the step 4 question for that finding allows a code change or an Ignore mark. Nothing else counts as approval. In particular, "Next finding" in step 9 only means "show me the next finding". It never means "fix it".
- Never edit code, run a fix or mark a finding in the checklist before the user has answered step 4 for that finding.

## 1. Find the review
- List `docs/local/reviews/review-*.md`. Ignore the `archive/` folder.
- Stop and say so if there is none. Tell the user to run `/review`.
- Use the newest file. If there are several, say which one you use and name the others.

## 2. Find the first open finding
- Read the `## Summary and checklist` section.
- The first line that starts with `- [ ]` is the open finding. Take its id.
- If no open line is left, go to step 10.
- Read that finding's section, headed `## <ID> <title>`, for locations, problem and fix.
- For a frontend finding with sketches, open the before and after files named in its section.

## 3. Present it
Show the full details of the finding exactly as the review agent returned them. Do not shorten, summarize or reword them. Copy every field from the finding's section in the report:
- id, severity, effort and title
- all locations as `file:line`
- the full problem text
- the full suggested fix text
- any other field the agent returned, such as evidence, rationale or impact
- the sketch paths, if any

Add your own check after the details. Check that the locations still match the code. If the code has changed and the finding no longer applies, say so and recommend Ignore.

Write the whole presentation as regular chat text before the question. Do not repeat it inside the question. The question text is one short line that names the finding id and asks what to do. Use AskUserQuestion only for the decision.

## 4. Ask what to do
Stop after the question and wait for the answer. Do not start work in the same turn.

Use AskUserQuestion with these options:
- **Fix as suggested**: implement the suggested fix.
- **Ignore**: mark the finding done and change nothing.

The user can also type an alternative fix through the "Other" answer. Treat that text as the fix to implement instead of the suggestion.

## 5. Ignore
- In the checklist, change `[ ]` to `[x]` and append ` — ignored` to that line.
- Do not touch code and do not commit.
- Go to step 9.

## 6. Fix
- Make sure you are on a branch that is not `main`. If you are on `main`, run `git switch -c fix/review-<YYYY-MM-DD>`. If you are on another branch, ask the user whether to use it or branch from `main`.
- Run `git status --short`. Stop if the working tree is not clean, because each fix must be its own commit. Ignored files such as `docs/local/` do not count.
- Implement the fix as suggested or as the user wrote it. Change only what the finding needs.
- Read `docs/development-rules.md` first and follow it for code, tests, migrations, docs and UI.
- Do not change anything outside the scope of the finding. Note related problems for the user instead.

## 7. Verify
Do not say the fix works until you have seen it work.
- Run the tests that cover the change.
- Run `npm run check`. Read its exit code in the same command, for example `npm run check; echo "CHECK_EXIT=$?"`. Do not call it passed from the tail of the output or from the exit code of a background wrapper.
- For a finding about a bug, reproduce it first or write a test that fails before the fix and passes after.
- For a UI change, check it in Chrome against `npm run dev`. Compare with the after sketch if there is one.
- The Docker instance holds the real data. Look at it if you must, but never write to it. Use `npm run dev` for anything that writes.
- If verification fails, fix the cause and run it again. If you cannot, show the failure to the user and ask. Do not commit a failing fix.
- Report what you ran and what you saw.

## 8. Commit
- Stage files by name. Never use `git add -A` and never stage `.env`.
- Commit message is a Conventional Commit. Use `fix` for bugs and `refactor`, `perf`, `docs` or `test` when they fit better. Put the finding id in the title, for example `fix(server): reject oversized If-Match values (AR-003)`.
- Add a short body when the why is not obvious. Wrap body lines at 100 characters. End with this trailer:

```
Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
```

- The hooks run normally. If one fails, fix the cause and commit again as a new commit.
- In the checklist, change `[ ]` to `[x]` and append ` — fixed in <short sha>`.

## 9. Continue or stop
Use AskUserQuestion with these options:
- **Next finding**: go back to step 2, then present the finding (step 3) and ask Fix or Ignore (step 4). Do not fix anything yet.
- **Stop**: end here.

If the user stops and there are fix commits that are not shipped, ask whether to ship them now. If yes, go to step 12. The report stays in place with its open items.

## 10. Improve the guidelines
When no `- [ ]` line is left, and before archiving or shipping, look back over all findings in the report, fixed and ignored. Suggest changes to the repo guidelines so the same kind of issue does not come back.

Where to look:
- `CLAUDE.md`, `docs/development-rules.md`, `docs/architecture.md` and `docs/architecture/`, `docs/terminology.md`, `docs/design-brief.md`, `docs/decisions/`.
- Read the relevant files first. Do not suggest a rule that already exists. Suggest a stronger wording if the rule exists but was missed.

How to write a suggestion:
- Each rule must be generic. It covers a whole class of issue, not the one case you just fixed.
- Good: "Do every uniqueness check on a lowercased value in the database."
- Bad: "The user endpoint should return a create date."
- Group findings that share a cause into one rule. Skip findings that are one-off mistakes with no general lesson.
- State the target file, the section and the exact text to add or change.

Process:
- Present all suggestions as regular chat text. Number them. For each one, name the finding ids it comes from.
- Use AskUserQuestion once to ask which suggestions to apply: all, none, or pick some via "Other".
- Never edit a guideline file before the user answers.
- Apply the approved ones. Stage the files by name and commit them as one commit, for example `docs: add guidelines from review findings`, with the trailer from step 8. Do not bump the version.
- If there are no useful suggestions, say so and go on.
- If there are no fix commits and no approved guideline changes, skip the commit.

## 11. Archive the review
After step 10:
- Create `docs/local/reviews/archive/` if needed.
- Move the markdown file, the HTML file with the same name, and the `review-<stamp>-sketches/` folder if it exists, into the archive. Use `mv`, not copy.
- Tell the user where they are.

## 12. Ship
- If there are no commits at all (every finding was ignored and no guideline change was applied), say so and stop.
- Otherwise run the `release` skill. Suggest a title such as `fix: resolve review findings` and let the `release` skill confirm it with the user.
- Do not merge. The `release` skill asks for approval before it merges.

## Writing style
Do not join clauses with semicolons in commit messages, PR bodies or replies. Use short sentences or bullet lists.
