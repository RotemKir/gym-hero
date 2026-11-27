#!/usr/bin/env node
// Builds the review report from the raw reviewer replies.
//
// Usage: node .claude/skills/review/build-report.mjs <inputs-dir | input.json>
//
// Input directory: holds architect.json, frontend.json and db.json, each written by its reviewer,
// and an optional meta.json with { "preexisting": [...] }. A missing or unparsable file is a failed reviewer.
//
// Input JSON (single file form):
//   {
//     "agents": { "architect": <reply|null>, "frontend": <reply|null>, "db": <reply|null> },
//     "failed": { "<agent>": "raw text of an invalid reply" },
//     "preexisting": ["<id or name of a gh-review- resource that existed before the run>"]
//   }
//
// It validates the replies, assigns ids, verifies the Docker cleanup, and writes
// docs/local/reviews/review-<stamp>.md, review-<stamp>.html and, for frontend findings with
// sketches, the folder review-<stamp>-sketches/.
// Prints one JSON summary on stdout. Exits 1 if no reply was usable.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const inputPath = process.argv[2];
if (!inputPath) {
  console.error("Usage: node build-report.mjs <inputs-dir | input.json>");
  process.exit(2);
}

const AGENTS = {
  architect: { prefix: "AR", name: "Architect" },
  frontend: { prefix: "FR", name: "Frontend" },
  db: { prefix: "DB", name: "DB" },
};
const SEVERITIES = ["critical", "high", "medium", "low", "info"];
const EFFORTS = ["S", "M", "L"];

function loadInput(path) {
  if (!statSync(path).isDirectory()) return JSON.parse(readFileSync(path, "utf8"));
  const loaded = { agents: {}, failed: {}, preexisting: [] };
  for (const key of Object.keys(AGENTS)) {
    const file = join(path, `${key}.json`);
    if (!existsSync(file)) {
      loaded.failed[key] = `${key}.json was not written`;
      continue;
    }
    try {
      loaded.agents[key] = JSON.parse(readFileSync(file, "utf8"));
    } catch (e) {
      loaded.failed[key] = `${key}.json is not valid JSON: ${e.message}`;
    }
  }
  const meta = join(path, "meta.json");
  if (existsSync(meta)) loaded.preexisting = JSON.parse(readFileSync(meta, "utf8")).preexisting ?? [];
  return loaded;
}
const input = loadInput(inputPath);
const failed = { ...(input.failed ?? {}) };
const preexisting = new Set(input.preexisting ?? []);

// ---------- validate ----------
function validate(key, reply) {
  const errors = [];
  if (!reply || typeof reply !== "object") return ["reply is not an object"];
  if (reply.agent !== key) errors.push(`agent must be "${key}"`);
  if (typeof reply.summary !== "string") errors.push("summary must be a string");
  const sb = reply.sandbox;
  if (!sb || typeof sb !== "object") errors.push("sandbox missing");
  else {
    for (const k of ["containers", "networks", "volumes", "images"]) {
      if (!Array.isArray(sb.resources?.[k])) errors.push(`sandbox.resources.${k} must be an array`);
    }
  }
  if (!Array.isArray(reply.findings)) errors.push("findings must be an array");
  else {
    reply.findings.forEach((f, i) => {
      const at = `findings[${i}]`;
      for (const k of ["title", "category", "description", "recommendation"]) {
        if (typeof f[k] !== "string" || !f[k]) errors.push(`${at}.${k} must be a non-empty string`);
      }
      if (!SEVERITIES.includes(f.severity)) errors.push(`${at}.severity invalid`);
      if (!EFFORTS.includes(f.effort)) errors.push(`${at}.effort invalid`);
      if (!Array.isArray(f.location) || !f.location.every((l) => typeof l?.file === "string" && Number.isInteger(l?.line))) {
        errors.push(`${at}.location invalid`);
      }
    });
  }
  return errors;
}

const accepted = {};
for (const key of Object.keys(AGENTS)) {
  const reply = input.agents?.[key];
  if (!reply) {
    failed[key] ??= "no reply";
    continue;
  }
  const errors = validate(key, reply);
  if (errors.length) failed[key] = `Invalid reply: ${errors.join("; ")}`;
  else accepted[key] = reply;
}
if (!Object.keys(accepted).length) {
  console.error("No usable reviewer reply.");
  console.error(JSON.stringify(failed, null, 2));
  process.exit(1);
}

// ---------- ids ----------
const findings = [];
const agentInfo = {};
for (const [key, reply] of Object.entries(accepted)) {
  const { prefix, name } = AGENTS[key];
  const sorted = reply.findings
    .map((f, i) => ({ f, i }))
    .sort((a, b) => SEVERITIES.indexOf(a.f.severity) - SEVERITIES.indexOf(b.f.severity) || a.i - b.i);
  sorted.forEach(({ f }, n) => {
    const hasSketch = key === "frontend" && f.sketch?.before_html && f.sketch?.after_html;
    findings.push({
      id: `${prefix}-${String(n + 1).padStart(3, "0")}`,
      agent: key,
      sev: f.severity,
      effort: f.effort,
      cat: f.category,
      title: f.title,
      loc: f.location.map((l) => (l.line > 0 ? `${l.file}:${l.line}` : l.file)),
      desc: f.description,
      rec: f.recommendation,
      before: hasSketch ? f.sketch.before_html : undefined,
      after: hasSketch ? f.sketch.after_html : undefined,
    });
  });
  agentInfo[key] = { prefix, name, summary: reply.summary, sandbox: reply.sandbox, count: reply.findings.length };
}

// ---------- docker cleanup ----------
function docker(args) {
  try {
    const out = execFileSync("docker", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    return { ok: true, out };
  } catch (e) {
    return { ok: false, err: `${e.stderr ?? ""}${e.message ?? ""}` };
  }
}
const KIND_CMD = {
  containers: ["container", "inspect"],
  networks: ["network", "inspect"],
  volumes: ["volume", "inspect"],
  images: ["image", "inspect"],
};
const cleanupRows = [];
let dockerUnavailable = false;
for (const [key, a] of Object.entries(agentInfo)) {
  for (const [kind, [noun, verb]] of Object.entries(KIND_CMD)) {
    for (const id of a.sandbox.resources[kind]) {
      const r = docker([noun, verb, id]);
      let state;
      if (r.ok) state = "STILL PRESENT";
      else if (/no such|not found/i.test(r.err)) state = "removed";
      else {
        state = "could not verify";
        dockerUnavailable = true;
      }
      cleanupRows.push({ agent: AGENTS[key].name, kind: kind.slice(0, -1), id, state });
    }
  }
}
const leftovers = [];
const listings = [
  ["container", ["ps", "-a", "--filter", "name=gh-review-", "--format", "{{.ID}} {{.Names}}"]],
  ["network", ["network", "ls", "--filter", "name=gh-review-", "--format", "{{.ID}} {{.Name}}"]],
  ["volume", ["volume", "ls", "--filter", "name=gh-review-", "--format", "{{.Name}}"]],
  ["image", ["images", "--filter", "reference=gh-review-*", "--format", "{{.ID}} {{.Repository}}:{{.Tag}}"]],
];
for (const [kind, args] of listings) {
  const r = docker(args);
  if (!r.ok) {
    dockerUnavailable = true;
    continue;
  }
  for (const line of r.out.split(/\r?\n/).filter(Boolean)) {
    const tokens = line.split(" ");
    if (tokens.some((t) => preexisting.has(t))) continue;
    leftovers.push({ kind, entry: line });
  }
}
const survivors = cleanupRows.filter((r) => r.state === "STILL PRESENT");
const unverified = cleanupRows.filter((r) => r.state === "could not verify");
const usedSandbox = Object.values(agentInfo).some((a) => a.sandbox.used);
let verdict;
if (survivors.length || leftovers.length) verdict = "survivors";
else if (dockerUnavailable || unverified.length) verdict = "unverified";
else verdict = "clean";
const sandboxErrors = Object.values(agentInfo)
  .filter((a) => a.sandbox.error)
  .map((a) => `${a.name}: ${a.sandbox.error}`);
const cleanup = { verdict, usedSandbox, rows: cleanupRows, leftovers, sandboxErrors };

// ---------- meta ----------
function git(args) {
  try {
    return execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
  } catch {
    return "unknown";
  }
}
const now = new Date();
const p = (n) => String(n).padStart(2, "0");
const date = `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
const stamp = `${date}-${p(now.getHours())}${p(now.getMinutes())}`;
const meta = { date, commit: git(["rev-parse", "--short", "HEAD"]), branch: git(["branch", "--show-current"]) };

// ---------- markdown ----------
const rel = (path) => path.replace(/\\/g, "/").replace(root.replace(/\\/g, "/") + "/", "");
const REPORT_DIR = "docs/local/reviews";
const sketchDirRel = `${REPORT_DIR}/review-${stamp}-sketches`;
const mdLines = [];
const w = (s = "") => mdLines.push(s);
w(`# Gym Hero review ${meta.date}`);
w();
w(`- Commit: \`${meta.commit}\``);
w(`- Branch: \`${meta.branch}\``);
w("- Scope: whole project");
w();
w("## Summary and checklist");
w();
w("Change `[ ]` to `[x]` when a finding is fixed. In a new session ask: which items in this file are still open?");
w();
for (const f of findings) w(`- [ ] ${f.id} (${f.sev}, effort ${f.effort}) ${f.title}`);
w();
w("## Reviewers");
w();
for (const a of Object.values(agentInfo)) {
  const sb =a.sandbox.used ? (a.sandbox.error ? `used, error: ${a.sandbox.error}` : "used") : "not used";
  w(`- **${a.name} (${a.prefix})**: ok, ${a.count} findings. Sandbox: ${sb}. ${a.summary}`);
}
for (const [key, why] of Object.entries(failed)) {
  if (!accepted[key]) w(`- **${AGENTS[key].name} (${AGENTS[key].prefix})**: FAILED. ${String(why).slice(0, 500)}`);
}
w();
w("## Findings");
w();
for (const f of findings) {
  w(`## ${f.id} ${f.title}`);
  w();
  w(`- Severity: ${f.sev}`);
  w(`- Effort: ${f.effort}`);
  w(`- Category: ${f.cat}`);
  w(`- Locations: ${f.loc.map((l) => `\`${l}\``).join(", ")}`);
  w();
  w(`**Problem.** ${f.desc}`);
  w();
  w(`**Fix.** ${f.rec}`);
  if (f.before) {
    w();
    w(`Sketches: \`${sketchDirRel}/${f.id}-before.html\` and \`${sketchDirRel}/${f.id}-after.html\`.`);
  }
  w();
}
w("## Docker cleanup");
w();
if (!usedSandbox) w("- No reviewer used a Docker sandbox. There were no resource ids to inspect.");
for (const e of sandboxErrors) w(`- Sandbox error, ${e}`);
for (const r of cleanupRows) w(`- ${r.agent} ${r.kind} \`${r.id}\`: ${r.state}`);
w("- After the run, containers, networks, volumes and images matching `gh-review-` were listed.");
for (const l of leftovers) w(`  - STILL PRESENT ${l.kind}: \`${l.entry}\``);
if (!leftovers.length && !dockerUnavailable) w("  - None found.");
if (dockerUnavailable) w("  - Docker could not be queried, so cleanup is not verified.");
w(`- Verdict: ${verdict === "clean" ? "nothing left behind" : verdict === "survivors" ? "SURVIVORS, remove them by hand" : "could not verify"}.`);
w();
w("To fix, ask Claude to implement findings, for example: Implement AR-001, AR-004 and DB-002.");
w();

mkdirSync(join(root, REPORT_DIR), { recursive: true });
const mdPath = join(root, `${REPORT_DIR}/review-${stamp}.md`);
const htmlPath = join(root, `${REPORT_DIR}/review-${stamp}.html`);
writeFileSync(mdPath, mdLines.join("\n"));
const sketched = findings.filter((f) => f.before);
if (sketched.length) {
  mkdirSync(join(root, sketchDirRel), { recursive: true });
  for (const f of sketched) {
    writeFileSync(join(root, sketchDirRel, `${f.id}-before.html`), f.before);
    writeFileSync(join(root, sketchDirRel, `${f.id}-after.html`), f.after);
  }
}

// ---------- html ----------
const data = {
  meta,
  agents: Object.fromEntries(Object.values(agentInfo).map((a) => [a.prefix,{ name: a.name, summary: a.summary }])),
  failed: Object.entries(failed).filter(([k]) => !accepted[k]).map(([k, why]) => ({ name: AGENTS[k].name, why: String(why).slice(0, 500) })),
  findings,
  cleanup,
  sevOrder: SEVERITIES,
};
const json = JSON.stringify(data)
  .replace(/</g, "\\u003c")
  .split(String.fromCharCode(0x2028)).join("\\u2028")
  .split(String.fromCharCode(0x2029)).join("\\u2029");
const template = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "report-template.html"), "utf8");
writeFileSync(htmlPath, template.replace("__DATA__", () => json));

// ---------- summary ----------
const counts = {};
for (const f of findings) {
  counts[f.id.slice(0, 2)] ??= {};
  counts[f.id.slice(0, 2)][f.sev] = (counts[f.id.slice(0, 2)][f.sev] ?? 0) + 1;
}
console.log(
  JSON.stringify(
    {
      md: rel(mdPath),
      html: rel(htmlPath),
      total: findings.length,
      counts,
      failedReviewers: Object.keys(failed).filter((k) => !accepted[k]),
      cleanupVerdict: verdict,
      survivors: survivors.concat(leftovers),
      sandboxErrors,
    },
    null,
    2,
  ),
);
