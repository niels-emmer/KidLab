// Parent-side handler for the sandbox's PNG export message.
//
// Downloads are blocked inside the sandboxed iframe (no allow-downloads), so a
// template calls `KIDLAB.exportPng(canvas, name)` which posts:
//
//   { type: "kidlab-save", dataUrl: "data:image/png;base64,…", filename }
//
// This module is the only thing that reads that message and it is deliberately
// strict. Anything that does not look exactly like a small PNG data URL is
// dropped with one parent-side warning — never an exception into the child.
// See docs/INVARIANTS.md (PNG export bridge).

const PNG_PREFIX = "data:image/png;base64,";
const MAX_BYTES = 2 * 1024 * 1024; // 2 MiB of decoded image data
const SAFE_FILENAME = /^[a-z0-9-_]{1,60}$/;
const DEFAULT_FILENAME = "kidlab-artwork";

export function handleKidlabSave(dataUrl: unknown, filename: unknown): void {
  if (typeof dataUrl !== "string" || !dataUrl.startsWith(PNG_PREFIX)) {
    console.warn("KidLab export ignored: not a PNG data URL.");
    return;
  }

  const base64 = dataUrl.slice(PNG_PREFIX.length);
  let decoded: string;
  try {
    decoded = atob(base64);
  } catch {
    console.warn("KidLab export ignored: malformed base64 PNG data.");
    return;
  }
  if (decoded.length > MAX_BYTES) {
    console.warn("KidLab export ignored: image is larger than 2 MiB.");
    return;
  }

  const safeName =
    typeof filename === "string" && SAFE_FILENAME.test(filename) ? filename : DEFAULT_FILENAME;

  try {
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `${safeName}.png`;
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    link.remove();
  } catch {
    console.warn("KidLab export ignored: could not start the download.");
  }
}
