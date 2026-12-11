import * as React from "react";
import { api, ApiError, type AccountInfo, type AuthState, type Profile, type Tier } from "@/lib/api";
import {
  clearLegacyProgress,
  getCompletedChallenges,
  getOpenedLessons,
  setLastTier,
} from "@/lib/storage";

interface ProfileContextValue {
  profiles: Profile[];
  profile: Profile | null;
  profileId: string | null;
  account: AccountInfo | null;
  role: "kid" | "parent" | null;
  isParent: boolean;
  /** A parent is currently seeing the kid view through a hidden profile. */
  isPreview: boolean;
  previewTier: Tier | null;
  startPreview: (tier: Tier) => Promise<void>;
  exitPreview: () => Promise<void>;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  /** Kept for compatibility: selection is now a login. */
  selectProfile: (id: string) => void;
  /** Log out (the "switch user" action). */
  clearProfile: () => void;
  login: (username: string, password: string) => Promise<AuthState>;
  logout: () => Promise<void>;
  isExplorer: boolean;
  /** Larger controls and simpler copy for younger explorers. */
  big: boolean;
  updateProfileLocal: (next: Profile) => void;
}

const ProfileContext = React.createContext<ProfileContextValue | null>(null);

/** Move any pre-auth localStorage progress onto the just-logged-in account. */
async function importLegacyProgress(): Promise<void> {
  const challenges = getCompletedChallenges();
  const lessons = getOpenedLessons();
  if (challenges.length === 0 && lessons.length === 0) return;
  try {
    await api.importProgress({ challenges, lessons });
    clearLegacyProgress();
  } catch {
    /* try again next login; worst case the progress is local-only */
  }
}

export function ProfileProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = React.useState<Profile | null>(null);
  const [account, setAccount] = React.useState<AccountInfo | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const applyAuth = React.useCallback((state: AuthState) => {
    setAccount(state.account);
    setProfile(state.profile);
    if (state.profile) setLastTier(state.profile.tier);
  }, []);

  const refresh = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const state = await api.me();
      applyAuth(state);
    } catch (err) {
      applyAuth({ account: null, profile: null });
      // A 401 is simply "not logged in"; anything else is worth showing.
      if (err instanceof ApiError && err.status !== 401) {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  }, [applyAuth]);

  React.useEffect(() => {
    void refresh();
  }, [refresh]);

  const login = React.useCallback(
    async (username: string, password: string) => {
      const state = await api.login(username, password);
      applyAuth(state);
      if (state.profile) await importLegacyProgress();
      return state;
    },
    [applyAuth],
  );

  const logout = React.useCallback(async () => {
    try {
      await api.logout();
    } catch {
      /* clearing local state below is enough */
    }
    applyAuth({ account: null, profile: null });
  }, [applyAuth]);

  const selectProfile = React.useCallback((_id: string) => {
    // Selection is no longer a thing; log in instead.
  }, []);

  const clearProfile = React.useCallback(() => {
    void logout();
  }, [logout]);

  const updateProfileLocal = React.useCallback((next: Profile) => {
    setProfile((current) => (current && current.id === next.id ? next : current));
  }, []);

  const previewTier = account?.role === "parent" && profile ? profile.tier : null;
  const isPreview = previewTier !== null;

  const startPreview = React.useCallback(
    async (tier: Tier) => {
      await api.startPreview(tier);
      await refresh();
    },
    [refresh],
  );

  const exitPreview = React.useCallback(async () => {
    await api.exitPreview();
    await refresh();
  }, [refresh]);

  const value = React.useMemo<ProfileContextValue>(
    () => ({
      profiles: profile ? [profile] : [],
      profile,
      profileId: profile?.id ?? null,
      account,
      role: account?.role ?? null,
      isParent: account?.role === "parent" && !isPreview,
      isPreview,
      previewTier,
      startPreview,
      exitPreview,
      loading,
      error,
      refresh,
      selectProfile,
      clearProfile,
      login,
      logout,
      isExplorer: profile?.tier === "explorer",
      big: profile?.tier === "explorer",
      updateProfileLocal,
    }),
    [
      profile,
      account,
      isPreview,
      previewTier,
      startPreview,
      exitPreview,
      loading,
      error,
      refresh,
      selectProfile,
      clearProfile,
      login,
      logout,
      updateProfileLocal,
    ],
  );

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile(): ProfileContextValue {
  const ctx = React.useContext(ProfileContext);
  if (!ctx) throw new Error("useProfile must be used inside <ProfileProvider>");
  return ctx;
}

export function tierLabel(tier: Tier): string {
  return tier === "explorer" ? "Explorer" : "Builder";
}
