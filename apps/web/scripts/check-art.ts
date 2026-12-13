// Gate for the Road art registry (P2). Runs dependency-free with Node's
// built-in type stripping, like check:flow / check:templates:
//   npm --prefix apps/web run check:art
//
// It asserts:
//   1. every defined key follows lesson/<slug>, chapter/<slug>, status/<id>;
//   2. every defined key is a real chapter/lesson/status (no orphan art);
//   3. every chapter, lesson and status in the road map has real art (0
//      unintended fallbacks; a new lesson without art fails CI);
//   4. every expected key is a real asset (the RoadPoster fallback stays for a
//      deliberately removed key);
//   5. alt text is non-empty, viewBox/size is right, shapes are non-empty;
//   6. no text/image shape, only the accent-token palette, sane widths/dashes;
//   7. no remote URL, <image>, xlink:href or @import sneaks into the art;
//   8. the renderer still falls back to RoadPoster when a key is missing.
//
// Exit code 1 on any failure.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  ROAD_ART,
  type RoadArtDefinition,
  type RoadArtShape,
} from "../src/assets/road/art.ts";
import { LESSON_ROAD, ROAD_CHAPTERS, STATUS_LADDER } from "../../api/src/data/road.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const webSrc = path.resolve(here, "../src");
const read = (relative: string): string => fs.readFileSync(path.join(webSrc, relative), "utf8");

const ALLOWED_TYPES = new Set(["path", "circle", "ellipse", "rect", "line", "polyline", "polygon"]);
/** none / currentColor / hsl(var(--token)) / hsl(var(--token) / 0.15) */
const COLOR = /^(none|currentColor|hsl\(var\(--[a-z0-9-]+\)(?: \/ (?:0|1|0?\.[0-9]+))?\))$/;
const KEY = /^(lesson|chapter|status)\/[a-z0-9]+(?:-[a-z0-9]+)*$/;
const VIEWBOX = /^0 0 (\d+) (\d+)$/;

function definitionProblems(key: string, definition: RoadArtDefinition): string[] {
  const problems: string[] = [];
  if (!KEY.test(key)) problems.push(`key '${key}' does not follow lesson/ chapter/ status/`);
  if (!definition.alt || definition.alt.trim().length < 8) {
    problems.push(`'${key}' has no meaningful alt text`);
  }
  const match = VIEWBOX.exec(definition.viewBox);
  if (!match) {
    problems.push(`'${key}' has an invalid viewBox '${definition.viewBox}'`);
  } else if (key.startsWith("lesson/") && (match[1] !== "1600" || match[2] !== "900")) {
    problems.push(`'${key}' lesson hero must be 1600x900, got ${definition.viewBox}`);
  } else if (key.startsWith("chapter/") && (match[1] !== "1200" || match[2] !== "400")) {
    problems.push(`'${key}' chapter banner must be 1200x400, got ${definition.viewBox}`);
  } else if (key.startsWith("status/") && (match[1] !== "256" || match[2] !== "256")) {
    problems.push(`'${key}' status badge must be 256x256, got ${definition.viewBox}`);
  }
  if (!Array.isArray(definition.shapes) || definition.shapes.length === 0) {
    problems.push(`'${key}' has no shapes`);
  }
  for (const [index, shape] of (definition.shapes ?? []).entries()) {
    const where = `'${key}' shape ${index + 1}`;
    if (!ALLOWED_TYPES.has(shape.type)) {
      problems.push(`${where} has unsupported type '${String((shape as { type?: unknown }).type)}'`);
      continue;
    }
    for (const colorKey of ["fill", "stroke"] as const) {
      const value = (shape as Record<string, unknown>)[colorKey];
      if (value !== undefined && (typeof value !== "string" || !COLOR.test(value))) {
        problems.push(`${where} uses off-palette ${colorKey} '${String(value)}'`);
      }
    }
    if (shape.strokeWidth !== undefined && (!Number.isFinite(shape.strokeWidth) || shape.strokeWidth <= 0)) {
      problems.push(`${where} has an invalid strokeWidth`);
    }
    if (shape.opacity !== undefined && (shape.opacity < 0 || shape.opacity > 1)) {
      problems.push(`${where} has an invalid opacity`);
    }
    const dash = (shape as { dash?: unknown }).dash;
    if (dash !== undefined && (typeof dash !== "string" || !/^[0-9. ]+$/.test(dash))) {
      problems.push(`${where} has an invalid dash '${String(dash)}'`);
    }
  }
  return problems;
}

function main(): void {
  const failures: string[] = [];
  const chapterKeys = new Set(ROAD_CHAPTERS.map((chapter) => `chapter/${chapter.slug}`));
  const lessonKeys = new Set(Object.keys(LESSON_ROAD).map((slug) => `lesson/${slug}`));
  const statusKeys = new Set(STATUS_LADDER.map((status) => `status/${status.id}`));
  const expected = new Set([...chapterKeys, ...lessonKeys, ...statusKeys]);

  console.log("Road art registry");
  console.log("------------------------");

  for (const key of Object.keys(ROAD_ART)) {
    if (!expected.has(key)) failures.push(`art key '${key}' is not a real chapter/lesson/status`);
    failures.push(...definitionProblems(key, ROAD_ART[key]));
  }

  // P2b: every chapter, lesson and status in the road map must have real art.
  // A new lesson without an entry fails this gate (the fallback stays only for a
  // deliberately removed key).
  const missing = [...expected].filter((key) => !ROAD_ART[key]);
  for (const key of missing) failures.push(`missing art for '${key}'`);

  const real = [...expected].filter((key) => Boolean(ROAD_ART[key]));
  const fallback = [...expected].filter((key) => !ROAD_ART[key]);
  const coverage = `${real.length} real asset(s), ${fallback.length} fallback key(s) of ${expected.size}`;
  console.log(`${fallback.length === 0 ? "OK  " : "FAIL"} ${coverage}`);
  for (const key of real) console.log(`     art  ${key}`);
  for (const key of fallback) console.log(`     fall ${key}`);

  // No remote asset or text can enter the art system.
  const artSources = ["assets/road/art.ts", "components/RoadArt.tsx", "components/RoadPoster.tsx"];
  for (const file of artSources) {
    const source = read(file);
    const remote = [
      /https?:\/\//i,
      /<image\b/i,
      /xlink:href/i,
      /@import\b/i,
      /url\(\s*['"]?https?:/i,
    ];
    for (const pattern of remote) {
      if (pattern.test(source)) failures.push(`${file} contains a remote/embedded reference (${pattern})`);
    }
  }
  if (!read("components/RoadArt.tsx").includes("RoadPoster")) {
    failures.push("RoadArt no longer falls back to RoadPoster");
  } else {
    console.log("OK   fallback renderer present");
  }
  console.log("OK   no remote references in the art sources");

  // Prove the validator rejects the shapes we care about.
  const badColor = definitionProblems("lesson/probe", {
    alt: "A probe with a remote fill.",
    viewBox: "0 0 1600 900",
    shapes: [{ type: "rect", x: 0, y: 0, width: 10, height: 10, fill: "https://example.com/a.png" }],
  });
  if (!badColor.some((problem) => problem.includes("off-palette"))) {
    failures.push("self-test: a remote/off-palette fill was accepted");
  } else {
    console.log("OK   off-palette fill rejected");
  }
  const textShape = definitionProblems("chapter/probe", {
    alt: "A probe with a text node.",
    viewBox: "0 0 1200 400",
    shapes: [{ type: "text" } as unknown as RoadArtShape],
  });
  if (!textShape.some((problem) => problem.includes("unsupported type"))) {
    failures.push("self-test: a text shape was accepted");
  } else {
    console.log("OK   text shape rejected");
  }

  console.log("------------------------");
  if (failures.length > 0) {
    for (const failure of failures) console.log(`FAIL ${failure}`);
    console.log(`${failures.length} problem(s) in the Road art registry.`);
    process.exit(1);
  }
  console.log(`Road art is sound: ${real.length} real, ${fallback.length} fallback, every chapter/lesson/status covered.`);
}

main();
