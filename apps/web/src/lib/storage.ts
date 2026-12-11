import { useSyncExternalStore } from "react";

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
export const SOUND_STORAGE_KEY = "kidlab.sound";
export const LAST_TIER_STORAGE_KEY = "kidlab.lastTier";

export type StoredTier = "explorer" | "builder";

/** The tier of the last signed-in learner, so the front door can show their room. */
export function getLastTier(): StoredTier | null {
  const raw = readLocal(LAST_TIER_STORAGE_KEY);
  return raw === "explorer" || raw === "builder" ? raw : null;
}

export function setLastTier(tier: StoredTier): void {
  writeLocal(LAST_TIER_STORAGE_KEY, tier);
}

const SOUND_EVENT = "kidlab:sound-change";

/** Family sound preference. Muted by default (UI-SPEC §4.6). */
export function getSoundEnabled(): boolean {
  return readLocal(SOUND_STORAGE_KEY) === "true";
}

export function setSoundEnabled(enabled: boolean): void {
  writeLocal(SOUND_STORAGE_KEY, enabled ? "true" : "false");
  try {
    window.dispatchEvent(new Event(SOUND_EVENT));
  } catch {
    /* no window */
  }
}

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

function subscribeSound(onChange: () => void): () => void {
  window.addEventListener(SOUND_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(SOUND_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** Live view of the family sound preference; updates across the app on toggle. */
export function useSoundEnabled(): boolean {
  return useSyncExternalStore(subscribeSound, getSoundEnabled, () => false);
}
