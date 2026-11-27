# Review findings schema

Every review agent writes exactly one JSON object in this shape to `docs/local/reviews/inputs/<agent>.json`. The file holds nothing else. No prose before or after it and no code fence. The agent's chat reply is one line with the path and the finding count.

```json
{
  "agent": "architect | frontend | db",
  "summary": "Two or three sentences on the overall state of the area.",
  "sandbox": {
    "used": true,
    "error": null,
    "cleaned_up": true,
    "resources": {
      "containers": ["<full container id>"],
      "networks": ["<full network id>"],
      "volumes": ["<volume name>"],
      "images": ["<full image id>"]
    }
  },
  "findings": [
    {
      "title": "Short imperative or descriptive title",
      "severity": "critical | high | medium | low | info",
      "category": "Free text, for example correctness, layering, accessibility, index, naming",
      "location": [{ "file": "server/src/services/example.ts", "line": 42 }],
      "description": "What is wrong and why it matters. Cite evidence from the code or from a sandbox run.",
      "recommendation": "A concrete fix that someone can implement without further questions.",
      "effort": "S | M | L",
      "sketch": {
        "before_html": "<!doctype html>... self-contained HTML of the current UI",
        "after_html": "<!doctype html>... self-contained HTML of the proposed UI"
      }
    }
  ]
}
```

## Rules
- Do not assign finding ids. The review skill assigns `AR-001`, `FR-001` and `DB-001` style ids.
- `location.file` is repo-relative with forward slashes. `line` is 1-based. Use `0` only when the finding is about a whole file.
- `severity`: `critical` is data loss, security or a crash. `high` is a likely bug or a clear rule violation. `medium` is a real weakness. `low` is polish. `info` is an observation with no action needed.
- `effort`: `S` is under an hour, `M` is a few hours, `L` is a day or more.
- `sketch` is allowed only for frontend findings that require a UI change. Omit the key otherwise.
  - Both HTML strings must be fully self-contained with inline CSS and no external requests.
  - Use the colours, fonts and class names from `docs/design-brief.md` and `docs/style-guide.html`.
  - Show only the affected component, not the whole page.
- Report real problems only. Do not pad the list. An empty `findings` array is a valid answer.
- Every finding must point at a concrete place in the repo. Do not report generic advice.
- Mark anything you could not verify as a hypothesis inside `description`.

## Sandbox block
- `used` is `true` only if you tried to create a Docker sandbox.
- `error` holds the failure text if Docker failed, otherwise `null`. A Docker failure never stops the review. Continue from the code.
- `resources` lists the id of every container, network, volume and image you created. Record each id at the moment you create it.
- `cleaned_up` is `true` only after you removed every listed resource and confirmed with `docker inspect` (or `docker volume inspect`) that each one is gone.
- If you used no sandbox, set `used` to `false`, `cleaned_up` to `true` and leave the four arrays empty.
- The review skill re-checks every listed id on its own. Do not claim cleanup you did not verify.
