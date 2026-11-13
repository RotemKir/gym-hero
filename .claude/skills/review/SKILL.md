---
name: review
description: Full project review by three read-only sub agents (architect, frontend, DB). Produces an HTML artifact for reading and a markdown file with uniquely numbered findings and a checklist for implementing fixes.
model: sonnet
---

# Review the whole project

Runs three specialist reviewers in parallel and merges their findings. It takes no arguments and always covers the whole project. This skill never changes source code, never commits and never pushes. Never read or print `.env` values or Garmin tokens.

The reviewers are defined in `.claude/agents/` and run on Opus:
- `review-architect` for code correctness, domain driven design and coding best practices. Finding prefix `AR`.
- `review-frontend` for UI standards, usability and theme consistency, with before and after HTML sketches. Finding prefix `FR`.
- `review-db` for schema consistency, database best practices and query efficiency. Finding prefix `DB`.

The reply format they must follow is in `.claude/skills/review/findings-schema.md`.

The report is built by `.claude/skills/review/build-report.mjs` so that every run has the same format. Do not write the markdown or the HTML by hand.

## 1. Preflight
- Run `git rev-parse --show-toplevel` and confirm it is the gym-hero repo root.
- Run `git check-ignore docs/local/reviews/x`. Stop if it is not ignored, because the report must never be staged.
- Run `docker ps -a --filter "name=gh-review-" --format "{{.ID}} {{.Names}}"` and `docker volume ls --filter "name=gh-review-" --format "{{.Name}}"`. Keep the ids and names. They existed before the review and are not the reviewers' leftovers.

## 2. Launch the reviewers
- Start all three agents in one message so they run in parallel.
- Prompt for each: "Review the whole project in your area. Follow your instructions and `.claude/skills/review/findings-schema.md`. Return only the JSON object."
- Do not pass extra scope or hints. Do not tell them about each other.

## 3. Collect the replies
- Parse each reply as JSON.
- If a reply is not valid JSON, send that agent one follow-up asking for the corrected JSON only.
- If it is still invalid, put the raw text under `failed` and continue with the others.
- Write one input file to `docs/local/reviews/review-input.json`:

```json
{
  "agents": { "architect": {}, "frontend": {}, "db": {} },
  "failed": { "frontend": "raw text of an invalid reply" },
  "preexisting": ["ids and names from step 1"]
}
```

- Use the agents' JSON exactly as returned. Do not edit, merge or reword findings.
- Use `null` for an agent that failed, and list it under `failed`.

## 4. Build the report
Run `node .claude/skills/review/build-report.mjs docs/local/reviews/review-input.json`.

The script does all of this:
- It checks every reply against the schema. A reply that fails the check is reported as a failed reviewer.
- It sorts each agent's findings by severity and assigns ids `AR-001`, `FR-001`, `DB-001`.
- It checks the Docker cleanup itself. It runs `docker inspect` on every id in each agent's `sandbox.resources` and lists all `gh-review-` resources that are still present. It never removes anything.
- It writes `docs/local/reviews/review-<YYYY-MM-DD-HHmm>.md` with a summary checklist of all findings, one section per finding, and the cleanup result.
- It writes `docs/local/reviews/review-<YYYY-MM-DD-HHmm>.html` from `report-template.html`.
- It writes each frontend sketch to `docs/local/reviews/review-<YYYY-MM-DD-HHmm>-sketches/<ID>-before.html` and `<ID>-after.html`, and the finding in the markdown file points to them.
- It prints a JSON summary with both paths, counts, failed reviewers and the cleanup verdict.

If the script fails, report the error and stop. Fix the script or the input. Do not work around it by hand.

Delete `docs/local/reviews/review-input.json` after a successful run.

## 5. Publish the artifact
- Publish the `html` path from the summary with the Artifact tool. Pass `icon: "review"`. It stays private.
- Do not edit the HTML. If the layout needs a change, edit `report-template.html` and rebuild.

## 6. Report
Reply in chat with:
- the artifact link
- the markdown path
- finding counts per reviewer and severity
- the cleanup verdict
- any failed reviewer or sandbox error

If the verdict is `survivors`, list each resource and the exact command to remove it (`docker rm -f`, `docker network rm`, `docker volume rm`, `docker rmi`). Ask the user before removing anything. Never remove a resource that is not listed.

If the verdict is `unverified`, say that Docker could not be queried and that cleanup is not confirmed.

Keep it short. Do not repeat the findings.

## Checklist file
The markdown file starts with a checklist line for every finding, for example `- [ ] AR-001 (medium, effort S) Title`. When fixes land, change `[ ]` to `[x]` in that file. In a later session, ask which items are still open and implement them by id, or run the `fix-review` skill to work through them one at a time.

## Writing style
Do not join clauses with semicolons. Use short sentences or bullet lists.
