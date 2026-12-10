import * as React from "react";
import { api, type Profile, type Tier } from "@/lib/api";
import { PROFILE_STORAGE_KEY, readLocal, removeLocal, writeLocal } from "@/lib/storage";

interface ProfileContextValue {
  profiles: Profile[];
  profile: Profile | null;
  profileId: string | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  selectProfile: (id: string) => void;
  clearProfile: () => void;
  isExplorer: boolean;
  /** Larger controls and simpler copy for younger explorers. */
  big: boolean;
  updateProfileLocal: (next: Profile) => void;
}

const ProfileContext = React.createContext<ProfileContextValue | null>(null);

export function ProfileProvider({ children }: { children: React.ReactNode }) {
  const [profiles, setProfiles] = React.useState<Profile[]>([]);
  const [profileId, setProfileId] = React.useState<string | null>(() =>
    readLocal(PROFILE_STORAGE_KEY),
  );
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const refresh = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await api.listProfiles();
      setProfiles(list);
      setProfileId((current) => {
        if (current && !list.some((p) => p.id === current)) {
          removeLocal(PROFILE_STORAGE_KEY);
          return null;
        }
        return current;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load profiles.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void refresh();
  }, [refresh]);

  const selectProfile = React.useCallback((id: string) => {
    setProfileId(id);
    writeLocal(PROFILE_STORAGE_KEY, id);
  }, []);

  const clearProfile = React.useCallback(() => {
    setProfileId(null);
    removeLocal(PROFILE_STORAGE_KEY);
  }, []);

  const updateProfileLocal = React.useCallback((next: Profile) => {
    setProfiles((prev) => prev.map((p) => (p.id === next.id ? next : p)));
  }, []);

  const profile = React.useMemo(
    () => profiles.find((p) => p.id === profileId) ?? null,
    [profiles, profileId],
  );

  const value = React.useMemo<ProfileContextValue>(
    () => ({
      profiles,
      profile,
      profileId: profile?.id ?? null,
      loading,
      error,
      refresh,
      selectProfile,
      clearProfile,
      isExplorer: profile?.tier === "explorer",
      big: profile?.tier === "explorer",
      updateProfileLocal,
    }),
    [
      profiles,
      profile,
      loading,
      error,
      refresh,
      selectProfile,
      clearProfile,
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
