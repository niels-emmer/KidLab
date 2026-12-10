import { getDb } from '../db';
import { getParentPinRecord, isSetupComplete } from './store';
import { hasParentAccount } from './accounts';

export interface OnboardingState {
  /** No parent account yet and no legacy PIN: show the fresh setup wizard. */
  needsSetup: boolean;
  /** No parent account yet but a legacy parent PIN exists: show the upgrade screen. */
  needsMigration: boolean;
  /** A parent account exists (the app is in normal running mode). */
  setupComplete: boolean;
}

/**
 * The parent account — not the `setup_complete` sentinel — is the source of
 * truth for "is this install set up?". The sentinel is kept for backwards
 * compatibility and is written when the parent account is created.
 */
export function onboardingState(db = getDb()): OnboardingState {
  const hasParent = hasParentAccount();
  const legacyPin = getParentPinRecord(db) !== null;
  return {
    needsSetup: !hasParent && !legacyPin,
    needsMigration: !hasParent && legacyPin,
    setupComplete: hasParent || isSetupComplete(db),
  };
}
