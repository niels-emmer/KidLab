const COMPLETED_KEY = "kidlab.completedChallenges";

export function getCompletedChallenges(): string[] {
  try {
    const raw = localStorage.getItem(COMPLETED_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

export function isChallengeCompleted(slug: string): boolean {
  return getCompletedChallenges().includes(slug);
}

export function markChallengeCompleted(slug: string): void {
  const current = getCompletedChallenges();
  if (current.includes(slug)) return;
  try {
    localStorage.setItem(COMPLETED_KEY, JSON.stringify([...current, slug]));
  } catch {
    /* storage unavailable */
  }
}

const OPENED_LESSONS_KEY = "kidlab.openedLessons";

export function getOpenedLessons(): string[] {
  try {
    const raw = localStorage.getItem(OPENED_LESSONS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

export function markLessonOpened(slug: string): void {
  const current = getOpenedLessons();
  if (current.includes(slug)) return;
  try {
    localStorage.setItem(OPENED_LESSONS_KEY, JSON.stringify([...current, slug]));
  } catch {
    /* storage unavailable */
  }
}

export const PROFILE_STORAGE_KEY = "kidlab.profileId";
export const THEME_STORAGE_KEY = "kidlab.theme";

/** Remove the pre-auth progress keys after importing them to the server. */
export function clearLegacyProgress(): void {
  try {
    localStorage.removeItem(COMPLETED_KEY);
    localStorage.removeItem(OPENED_LESSONS_KEY);
  } catch {
    /* storage unavailable */
  }
}

export function readLocal(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeLocal(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage unavailable */
  }
}

export function removeLocal(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    /* storage unavailable */
  }
}
