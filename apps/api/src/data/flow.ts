/**
 * Server-side mirror of the locked Learn → Make mapping.
 *
 * The authored contract lives in `apps/web/src/lib/flow.ts` (that is the copy the
 * UI reads and the one reviewers edit); this mirror exists because the web bundle
 * is built in its own Docker stage and cannot import across apps. The seed writes
 * `lessons.make_template_id` from here, so an existing database gains the column's
 * values on the next boot without a content copy-paste.
 *
 * `apps/web/scripts/check-flow.ts` compares the two files and fails CI when they
 * disagree, so treat an edit to one as an edit to both.
 *
 * `makeTemplateId` is either a gallery template id or the sentinel `starter`
 * (meaning "the lesson's own starter files are the Make").
 */
import challengeKinds from './challenge-kinds.json';
import lessonMake from './lesson-make.json';

export const MAKE_FROM_STARTER = 'starter';

export interface LessonMakeSeed {
  makeTemplateId: string;
  alternativeTemplateIds: string[];
}

export const LESSON_MAKE: Record<string, LessonMakeSeed> = lessonMake;

/**
 * Mirror of `CHALLENGE_KINDS` in `apps/web/src/lib/flow.ts`: every seeded
 * challenge and the kind its Play → Make route is derived from. Phase 5 reads the
 * web copy, so the two are gated twice — the seed refuses to boot when this mirror
 * disagrees with `CHALLENGE_SEEDS`, and `check:flow` fails when the web copy
 * disagrees with this file.
 */
export const CHALLENGE_KINDS: Record<string, string> = challengeKinds;

/**
 * Challenge → Make is resolved from `challenges.kind` in code (see
 * `apps/web/src/lib/flow.ts` CHALLENGE_MAKE), never stored per challenge, so the
 * `challenges.make_template_id` column is only an override seam. Phase 3 ships the
 * `code` route (a new project from `starter_files`); the puzzle routes land with
 * the sandboxes in Phase 4/5.
 */
