---
name: fix-review
description: Work through the open findings of a /review report one at a time. Present each finding, then ignore it or fix, verify and commit it. Archive the report when done and ship the fixes.
---

# Handle review findings

Walks through the newest review under `docs/local/reviews/`. One finding at a time, the user decides, you act. Follow `CLAUDE.md` and `docs/development-rules.md` for every code change. Never commit on `main`. Never read or print `.env` values or Garmin tokens.

Do not tick `docs/plan.md` or use case boxes here. Do not bump the version here. The `ship` skill does that.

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
Show:
- id, severity, effort and title
- the locations as `file:line`
- the problem
- the suggested fix
- the sketch paths, if any

Keep it short. Check that the locations still match the code. If the code has changed and the finding no longer applies, say so and recommend Ignore.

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

If the user stops and there are fix commits that are not shipped, ask whether to ship them now. If yes, go to step 11. The report stays in place with its open items.

## 10. Archive the review
When no `- [ ]` line is left:
- Create `docs/local/reviews/archive/` if needed.
- Move the markdown file, the HTML file with the same name, and the `review-<stamp>-sketches/` folder if it exists, into the archive. Use `mv`, not copy.
- Tell the user where they are.

## 11. Ship
- If there are no fix commits (every finding was ignored), say so and stop.
- Otherwise run the `ship` skill. Suggest a title such as `fix: resolve review findings` and let the `ship` skill confirm it with the user.
- Do not merge. The `ship` skill asks for approval before it merges.

## Writing style
Do not join clauses with semicolons in commit messages, PR bodies or replies. Use short sentences or bullet lists.
