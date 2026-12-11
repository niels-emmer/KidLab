/**
 * Integrity checks for the authored lesson → challenge links.
 *
 * The mapping is hand-maintained data (`LESSON_CHALLENGE_LINKS` in
 * `data/curriculum.ts`), so a typo or a coped row must fail loudly rather than
 * shipping a "Go to Play" button that 404s. The same validator runs at seed time
 * (throws) and in CI (`scripts/check-content.ts`).
 */

export interface LessonLink {
  slug: string;
  challengeSlugs?: string[];
}

/**
 * Return one human-readable problem per broken link. An empty array means the
 * mapping is sound. Empty arrays are allowed (a lesson without a mission keeps
 * the `/challenges` fallback); unknown, empty, or duplicated slugs are not.
 */
export function validateLessonChallengeLinks(
  lessons: ReadonlyArray<LessonLink>,
  knownChallengeSlugs: ReadonlyArray<string> | ReadonlySet<string>,
): string[] {
  const known = knownChallengeSlugs instanceof Set ? knownChallengeSlugs : new Set(knownChallengeSlugs);
  const problems: string[] = [];
  /** challenge slug -> first lesson that claimed it */
  const owner = new Map<string, string>();

  for (const lesson of lessons) {
    const links = lesson.challengeSlugs ?? [];
    const seenHere = new Set<string>();
    for (const slug of links) {
      if (!slug) {
        problems.push(`lesson '${lesson.slug}' has an empty challenge slug`);
        continue;
      }
      if (!known.has(slug)) {
        problems.push(`lesson '${lesson.slug}' links unknown challenge '${slug}'`);
      }
      if (seenHere.has(slug)) {
        problems.push(`lesson '${lesson.slug}' lists '${slug}' twice`);
      }
      seenHere.add(slug);

      const previous = owner.get(slug);
      if (previous && previous !== lesson.slug) {
        problems.push(`challenge '${slug}' is linked by both '${previous}' and '${lesson.slug}'`);
      } else {
        owner.set(slug, lesson.slug);
      }
    }
  }

  return problems;
}
