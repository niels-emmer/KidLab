import * as React from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { ShellLayout } from "@/components/AppShell";
import { useProfile } from "@/contexts/ProfileProvider";
import { LoadingState } from "@/components/States";
import { LaunchPage } from "@/pages/Launch";
import { JoinPage } from "@/pages/Join";
import { ResetPage } from "@/pages/Reset";
import { HomePage } from "@/pages/Home";
import { RoadPage } from "@/pages/Road";
import { LearnPage } from "@/pages/Learn";
import { LessonDetailPage } from "@/pages/LessonDetail";
import { ChallengesPage } from "@/pages/Challenges";
import { StudioPage } from "@/pages/Studio";
import { ParentPage } from "@/pages/Parent";
import { ScoreboardPage } from "@/pages/Scoreboard";
import { CertificatesPage } from "@/pages/Certificates";
import { CertificatePrintPage } from "@/pages/CertificatePrint";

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

/** Kid pages: a session with a learner profile, and not a parent account. */
function RequireKid({ children }: { children: React.ReactNode }) {
  const { account, profile, loading, isPreview } = useProfile();
  const location = useLocation();

  if (loading) return <LoadingState label="Getting things ready…" className="py-24" />;
  if (!account) return <Navigate to="/" replace state={{ from: location.pathname }} />;
  if (account.role === "parent" && !isPreview) return <Navigate to="/parent" replace />;
  if (!profile) return <Navigate to="/" replace />;
  return <>{children}</>;
}

/** Any signed-in account (the certificate print view is kid-owned or parent-read). */
function RequireSession({ children }: { children: React.ReactNode }) {
  const { account, loading } = useProfile();
  if (loading) return <LoadingState label="Checking your access…" className="py-24" />;
  if (!account) return <Navigate to="/" replace />;
  return <>{children}</>;
}

/** The Grown-ups area is the parent account only. */
function RequireParent({ children }: { children: React.ReactNode }) {
  const { account, loading } = useProfile();
  if (loading) return <LoadingState label="Checking your access…" className="py-24" />;
  if (!account) return <Navigate to="/" replace />;
  if (account.role !== "parent") return <Navigate to="/home" replace />;
  return <>{children}</>;
}

export function App() {
  return (
    <Routes>
      <Route path="/" element={<LaunchPage />} />
      <Route path="/join" element={<JoinPage />} />
      <Route path="/join/:code" element={<JoinPage />} />
      <Route path="/reset/:token" element={<ResetPage />} />
      <Route element={<ShellLayout />}>
        <Route
          path="/home"
          element={
            <RequireKid>
              <HomePage />
            </RequireKid>
          }
        />
        <Route
          path="/road"
          element={
            <RequireKid>
              <RoadPage />
            </RequireKid>
          }
        />
        <Route
          path="/learn"
          element={
            <RequireKid>
              <LearnPage />
            </RequireKid>
          }
        />
        <Route
          path="/learn/:slug"
          element={
            <RequireKid>
              <LessonDetailPage />
            </RequireKid>
          }
        />
        <Route
          path="/challenges"
          element={
            <RequireKid>
              <ChallengesPage />
            </RequireKid>
          }
        />
        <Route
          path="/challenges/:slug"
          element={
            <RequireKid>
              <Deferred>
                <ChallengeDetailPage />
              </Deferred>
            </RequireKid>
          }
        />
        <Route
          path="/studio"
          element={
            <RequireKid>
              <StudioPage />
            </RequireKid>
          }
        />
        <Route
          path="/scoreboard"
          element={
            <RequireKid>
              <ScoreboardPage />
            </RequireKid>
          }
        />
        <Route
          path="/certificates"
          element={
            <RequireKid>
              <CertificatesPage />
            </RequireKid>
          }
        />
        <Route
          path="/certificates/:id"
          element={
            <RequireSession>
              <CertificatePrintPage />
            </RequireSession>
          }
        />
        <Route
          path="/parent"
          element={
            <RequireParent>
              <ParentPage />
            </RequireParent>
          }
        />
      </Route>
      <Route
        path="/studio/:projectId"
        element={
          <RequireKid>
            <Deferred>
              <StudioEditorPage />
            </Deferred>
          </RequireKid>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
