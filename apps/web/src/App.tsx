import * as React from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { ShellLayout } from "@/components/AppShell";
import { useProfile } from "@/contexts/ProfileProvider";
import { LoadingState } from "@/components/States";
import { LaunchPage } from "@/pages/Launch";
import { HomePage } from "@/pages/Home";
import { LearnPage } from "@/pages/Learn";
import { LessonDetailPage } from "@/pages/LessonDetail";
import { ChallengesPage } from "@/pages/Challenges";
import { StudioPage } from "@/pages/Studio";
import { ParentPage } from "@/pages/Parent";

// CodeMirror lives in these routes, so load them on demand to keep the initial bundle small.
const ChallengeDetailPage = React.lazy(() =>
  import("@/pages/ChallengeDetail").then((mod) => ({ default: mod.ChallengeDetailPage })),
);
const StudioEditorPage = React.lazy(() =>
  import("@/pages/StudioEditor").then((mod) => ({ default: mod.StudioEditorPage })),
);

function Deferred({ children }: { children: React.ReactNode }) {
  return (
    <React.Suspense
      fallback={<LoadingState label="Loading the workspace…" className="py-24" />}
    >
      {children}
    </React.Suspense>
  );
}

function RequireProfile({ children }: { children: React.ReactNode }) {
  const { profile, loading } = useProfile();
  const location = useLocation();

  if (loading) {
    return <LoadingState label="Getting things ready…" className="py-24" />;
  }
  if (!profile) {
    return <Navigate to="/" replace state={{ from: location.pathname }} />;
  }
  return <>{children}</>;
}

export function App() {
  return (
    <Routes>
      <Route path="/" element={<LaunchPage />} />
      <Route element={<ShellLayout />}>
        <Route
          path="/home"
          element={
            <RequireProfile>
              <HomePage />
            </RequireProfile>
          }
        />
        <Route path="/learn" element={<LearnPage />} />
        <Route path="/learn/:slug" element={<LessonDetailPage />} />
        <Route path="/challenges" element={<ChallengesPage />} />
        <Route
          path="/challenges/:slug"
          element={
            <Deferred>
              <ChallengeDetailPage />
            </Deferred>
          }
        />
        <Route
          path="/studio"
          element={
            <RequireProfile>
              <StudioPage />
            </RequireProfile>
          }
        />
        <Route path="/parent" element={<ParentPage />} />
      </Route>
      <Route
        path="/studio/:projectId"
        element={
          <RequireProfile>
            <Deferred>
              <StudioEditorPage />
            </Deferred>
          </RequireProfile>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
