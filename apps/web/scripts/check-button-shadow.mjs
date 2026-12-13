// Guard the soft button shadow against a silent Tailwind regression.
//
// A `shadow-[var(--shadow-button)]` arbitrary value compiles as a *shadow
// colour* utility, not a box-shadow, so the buttons quietly paint nothing. This
// check builds the web app itself and fails unless the literal declarations the
// button relies on are present in the emitted CSS.
//
// Wired as `npm --prefix apps/web run check:button-shadow` after the web build.

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const npm = process.platform === "win32" ? "npm.cmd" : "npm";

execFileSync(npm, ["run", "build"], { cwd: root, stdio: "inherit" });

const assetsDir = path.join(root, "dist", "assets");
if (!fs.existsSync(assetsDir)) {
  console.error("FAIL no dist/assets directory after the build");
  process.exit(1);
}

const css = fs
  .readdirSync(assetsDir)
  .filter((file) => file.endsWith(".css"))
  .map((file) => fs.readFileSync(path.join(assetsDir, file), "utf8"))
  .join("\n");

const expected = [
  "box-shadow:var(--shadow-button)",
  "box-shadow:var(--shadow-button-hover)",
];

let failed = false;
for (const declaration of expected) {
  const found = css.includes(declaration);
  console.log(`${found ? "OK  " : "FAIL"} ${declaration}`);
  if (!found) failed = true;
}

if (failed) {
  console.error("Button shadow utility did not emit a literal box-shadow.");
  process.exit(1);
}

console.log("OK   button shadows emit real box-shadows");
