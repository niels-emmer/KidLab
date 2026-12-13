import type { LessonConcept } from '../data/lesson-concepts';

/** A cell that is obviously a stand-in rather than a real example. */
const PLACEHOLDER_CELL = /^(tbd|todo|placeholder|example|n\/a|\.{3}|…)$/i;

/**
 * KidLab 2.1 — the "A closer look" authoring rules.
 *
 * Shared by `scripts/check-content.ts` (CI) and `seedIfNeeded` (boot), so a
 * missing or malformed concept block stops the build *and* the server rather
 * than shipping a lesson with no teaching step.
 */
export function lessonConceptProblems(
  slug: string,
  concept: LessonConcept | undefined | null,
): string[] {
  if (!concept) return [`lesson '${slug}' has no concept block`];
  const problems: string[] = [];

  const intro = concept.intro?.trim() ?? '';
  if (intro.length < 40) {
    problems.push(`lesson '${slug}' concept intro is ${intro.length} chars (need at least 40)`);
  }

  const headers = concept.headers ?? [];
  if (headers.length < 2 || headers.length > 3) {
    problems.push(`lesson '${slug}' concept has ${headers.length} headers (need 2-3)`);
  }
  if (headers.some((header) => !header.trim())) {
    problems.push(`lesson '${slug}' concept has an empty header`);
  }
  if (new Set(headers.map((header) => header.trim().toLowerCase())).size !== headers.length) {
    problems.push(`lesson '${slug}' concept repeats a header`);
  }

  const rows = concept.rows ?? [];
  if (rows.length < 3 || rows.length > 4) {
    problems.push(`lesson '${slug}' concept has ${rows.length} rows (need 3-4)`);
  }
  const seenRows = new Set<string>();
  rows.forEach((row, index) => {
    const label = `lesson '${slug}' concept row ${index + 1}`;
    if (row.length !== headers.length) {
      problems.push(`${label} has ${row.length} cells (need ${headers.length})`);
    }
    if (row.some((cell) => !cell.trim())) problems.push(`${label} has an empty cell`);
    if (row.some((cell) => PLACEHOLDER_CELL.test(cell.trim()))) {
      problems.push(`${label} is a placeholder`);
    }
    if (row.some((cell) => cell.length > 60)) {
      problems.push(`${label} has a cell longer than 60 chars`);
    }
    const key = row.map((cell) => cell.trim().toLowerCase()).join('\u0001');
    if (seenRows.has(key)) problems.push(`${label} duplicates another row`);
    seenRows.add(key);
  });

  return problems;
}
