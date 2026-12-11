// Gate for the Studio template gallery. Runs dependency-free with Node's
// built-in type stripping (`node --experimental-strip-types`), so it needs no
// test framework and no new devDependency. It is wired into CI after the web
// typecheck (see .github/workflows/ci.yml) and runnable as
// `npm --prefix apps/web run check:templates`.
//
// What it asserts for every gallery template:
//   1. id is unique, kebab-case, non-empty.
//   2. html is a fragment (no doctype/html/head/body/script) — buildSrcdoc wraps it.
//   3. js is syntactically valid (`new Function(js)` compiles).
//   4. css has no @import and no url(http… (no external assets).
//   5. no banned runtime API token in html/css/js.
//   6. tier is explorer|builder|both; title, description, emoji are non-empty.
//   7. every id has a PROJECT_KINDS label.
//   8. the API mirror in apps/api/src/routes/config.ts lists exactly these ids.
//   9. description is <= 90 characters (the gallery card is small).
//
// Exit code 1 if any template fails any check; prints a per-template table.

import fs from "node:fs";
import { fileURLToPath } from "node:url";
import {
  PROJECT_KINDS,
  RETIRED_TEMPLATE_IDS,
  TEMPLATES,
  type StarterTemplate,
} from "../src/lib/templates.ts";

const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const FRAGMENT_BANNED = /<!doctype|<html[\s>]|<head[\s>]|<body[\s>]|<script[\s>]/i;
const DESCRIPTION_MAX = 90;
const VALID_TIERS = new Set(["explorer", "builder", "both"]);

const BANNED_TOKENS = [
  "alert(",
  "confirm(",
  "prompt(",
  "localStorage",
  "sessionStorage",
  "indexedDB",
  "fetch(",
  "XMLHttpRequest",
  "WebSocket",
  "import(",
];

interface Failure {
  rule: string;
  detail: string;
}

function findBanned(text: string, field: string): Failure[] {
  const failures: Failure[] = [];
  for (const token of BANNED_TOKENS) {
    if (text.includes(token)) {
      failures.push({ rule: "banned-api", detail: `'${token}' in ${field}` });
    }
  }
  return failures;
}

function checkFiles(
  files: { html: string; css: string; js: string },
  where: string,
): Failure[] {
  const failures: Failure[] = [];
  if (FRAGMENT_BANNED.test(files.html)) {
    failures.push({ rule: "fragment", detail: `${where} html contains a document-level tag` });
  }
  if (/@import/.test(files.css)) {
    failures.push({ rule: "css-import", detail: `${where} css contains @import` });
  }
  if (/url\(\s*['"]?https?:/i.test(files.css)) {
    failures.push({ rule: "css-external", detail: `${where} css contains url(http…)` });
  }
  try {
    // Compile without executing: proves the JS parses the way the sandbox runs it.
    new Function(files.js);
  } catch (error) {
    failures.push({ rule: "js-syntax", detail: `${where} ${String(error)}` });
  }
  failures.push(...findBanned(files.html, `${where} html`));
  failures.push(...findBanned(files.css, `${where} css`));
  failures.push(...findBanned(files.js, `${where} js`));
  return failures;
}

function checkKnobs(template: StarterTemplate): Failure[] {
  const failures: Failure[] = [];
  const knobs = template.knobs;
  if (!knobs) return failures;

  if (knobs.specs.length === 0) {
    failures.push({ rule: "knobs", detail: "has knobs but no specs" });
  }
  const ids = new Set<string>();
  for (const spec of knobs.specs) {
    if (ids.has(spec.id)) {
      failures.push({ rule: "knob-id", detail: `duplicate '${spec.id}'` });
    }
    ids.add(spec.id);
    if (spec.kind === "choice") {
      if (!spec.options.some((option) => option.value === spec.default)) {
        failures.push({
          rule: "knob-default",
          detail: `${spec.id} default '${spec.default}' is not one of its options`,
        });
      }
    } else if (spec.kind === "slider") {
      if (
        typeof spec.default !== "number" ||
        spec.default < spec.min ||
        spec.default > spec.max
      ) {
        failures.push({
          rule: "knob-default",
          detail: `${spec.id} default ${spec.default} is outside ${spec.min}..${spec.max}`,
        });
      }
    } else if (typeof spec.default !== "boolean") {
      failures.push({ rule: "knob-default", detail: `${spec.id} toggle default is not boolean` });
    }
  }

  const defaults: Record<string, string | number | boolean> = {};
  for (const spec of knobs.specs) defaults[spec.id] = spec.default;
  try {
    const generated = knobs.generate(defaults);
    failures.push(...checkFiles(generated, "generated"));
  } catch (error) {
    failures.push({ rule: "knobs-generate", detail: `generate() threw: ${String(error)}` });
  }

  return failures;
}

function checkTemplate(template: StarterTemplate): Failure[] {
  const failures: Failure[] = [];
  const { id, title, description, tier, emoji, files } = template;

  if (!id || !KEBAB.test(id)) {
    failures.push({ rule: "id", detail: `'${id}' is not kebab-case` });
  }
  if (!title.trim()) failures.push({ rule: "title", detail: "empty" });
  if (!description.trim()) failures.push({ rule: "description", detail: "empty" });
  if (!emoji.trim()) failures.push({ rule: "emoji", detail: "empty" });
  if (description.length > DESCRIPTION_MAX) {
    failures.push({
      rule: "description-length",
      detail: `${description.length} > ${DESCRIPTION_MAX} chars`,
    });
  }
  if (!VALID_TIERS.has(tier)) {
    failures.push({ rule: "tier", detail: `'${tier}' not explorer|builder|both` });
  }
  if (!PROJECT_KINDS[id]) {
    failures.push({ rule: "label", detail: "missing PROJECT_KINDS entry" });
  }

  failures.push(...checkFiles(files, "files"));
  failures.push(...checkKnobs(template));

  return failures;
}

function readApiMirrorIds(): string[] {
  const configPath = fileURLToPath(
    new URL("../../../apps/api/src/routes/config.ts", import.meta.url),
  );
  const source = fs.readFileSync(configPath, "utf8");
  const start = source.indexOf("const TEMPLATES = [");
  const end = start === -1 ? -1 : source.indexOf("];", start);
  if (start === -1 || end === -1) {
    throw new Error("could not locate the TEMPLATES array in apps/api/src/routes/config.ts");
  }
  const block = source.slice(start, end);
  const ids: string[] = [];
  const idPattern = /id:\s*'([^']+)'/g;
  let match: RegExpExecArray | null;
  while ((match = idPattern.exec(block)) !== null) {
    ids.push(match[1]);
  }
  return ids;
}

/**
 * The API catalogue's titles. `check:content` resolves each lesson's Make name
 * from this same list, so a title that drifts from the gallery would make the
 * prose gate disagree with what a child actually sees.
 */
function readApiMirrorTitles(): Map<string, string> {
  const configPath = fileURLToPath(
    new URL("../../../apps/api/src/routes/config.ts", import.meta.url),
  );
  const source = fs.readFileSync(configPath, "utf8");
  const start = source.indexOf("const TEMPLATES = [");
  const end = start === -1 ? -1 : source.indexOf("];", start);
  if (start === -1 || end === -1) {
    throw new Error("could not locate the TEMPLATES array in apps/api/src/routes/config.ts");
  }
  const block = source.slice(start, end);
  const titles = new Map<string, string>();
  const entry = /\{\s*id:\s*'([^']+)',\s*title:\s*'([^']+)'/g;
  let match: RegExpExecArray | null;
  while ((match = entry.exec(block)) !== null) titles.set(match[1], match[2]);
  return titles;
}

function main(): void {
  let failures = 0;
  const seen = new Set<string>();

  console.log("Studio template check");
  console.log("--------------------");

  for (const template of TEMPLATES) {
    const problems: Failure[] = [];
    if (seen.has(template.id)) {
      problems.push({ rule: "duplicate-id", detail: template.id });
    }
    seen.add(template.id);
    problems.push(...checkTemplate(template));

    if (problems.length === 0) {
      console.log(`OK   ${template.id}`);
    } else {
      failures += problems.length;
      console.log(`FAIL ${template.id}`);
      for (const problem of problems) {
        console.log(`     - [${problem.rule}] ${problem.detail}`);
      }
    }
  }

  // 8. The API mirror must list exactly the web ids (order-insensitive).
  let mirrorIds: string[] = [];
  try {
    mirrorIds = readApiMirrorIds();
  } catch (error) {
    failures += 1;
    console.log(`FAIL api-mirror`);
    console.log(`     - [api-mirror] ${String(error)}`);
  }
  if (mirrorIds.length > 0) {
    const webIds = new Set(TEMPLATES.map((template) => template.id));
    const missingInApi = [...webIds].filter((id) => !mirrorIds.includes(id));
    const extraInApi = mirrorIds.filter((id) => !webIds.has(id));
    if (missingInApi.length === 0 && extraInApi.length === 0) {
      console.log("OK   api-mirror");
    } else {
      failures += 1;
      console.log("FAIL api-mirror");
      if (missingInApi.length > 0) {
        console.log(`     - [api-mirror] missing in config.ts: ${missingInApi.join(", ")}`);
      }
      if (extraInApi.length > 0) {
        console.log(`     - [api-mirror] extra in config.ts: ${extraInApi.join(", ")}`);
      }
    }
  }

  // Titles must match too: lesson prose names the Make by the gallery title, and
  // `check:content` resolves that title from config.ts.
  let mirrorTitles: Map<string, string> = new Map();
  try {
    mirrorTitles = readApiMirrorTitles();
  } catch (error) {
    failures += 1;
    console.log("FAIL api-mirror-titles");
    console.log(`     - [api-mirror] ${String(error)}`);
  }
  if (mirrorTitles.size > 0) {
    const drift = TEMPLATES.filter(
      (template) => mirrorTitles.get(template.id) !== template.title,
    );
    if (drift.length === 0) {
      console.log("OK   api-mirror-titles");
    } else {
      failures += drift.length;
      console.log("FAIL api-mirror-titles");
      for (const template of drift) {
        console.log(
          `     - [api-mirror] ${template.id}: web '${template.title}' != api '${mirrorTitles.get(template.id)}'`,
        );
      }
    }
  }

  console.log("--------------------");
  // Retired ids must stay labelled (existing projects read them) but leave the gallery.
  for (const id of RETIRED_TEMPLATE_IDS) {
    const inGallery = TEMPLATES.some((template) => template.id === id);
    if (inGallery) {
      failures += 1;
      console.log(`FAIL retired ${id}`);
      console.log(`     - [retired] still present in TEMPLATES`);
    } else if (!PROJECT_KINDS[id]) {
      failures += 1;
      console.log(`FAIL retired ${id}`);
      console.log(
        `     - [retired] missing PROJECT_KINDS label (old projects would show "Starter project")`,
      );
    } else {
      console.log(`OK   retired ${id}`);
    }
  }

  console.log("--------------------");
  if (failures > 0) {
    console.log(`${failures} problem(s) across ${TEMPLATES.length} template(s).`);
    process.exit(1);
  }
  console.log(`All ${TEMPLATES.length} templates pass.`);
}

main();
