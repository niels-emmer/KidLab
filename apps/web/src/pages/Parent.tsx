import * as React from "react";
import { useSearchParams } from "react-router-dom";
import { PageHeading } from "@/components/AppShell";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FamilyStatsCard } from "@/components/FamilyStatsCard";
import { ProfilesTab } from "@/pages/parent/ProfilesTab";
import { InvitesTab } from "@/pages/parent/InvitesTab";
import { LessonsTab } from "@/pages/parent/LessonsTab";
import { CertificatesTab } from "@/pages/parent/CertificatesTab";
import { LogsTab } from "@/pages/parent/LogsTab";
import { SettingsTab } from "@/pages/parent/SettingsTab";
import { StatsTab } from "@/pages/parent/StatsTab";
import { api, type FamilyStats } from "@/lib/api";
import { errorMessage } from "@/lib/utils";

/**
 * The Grown-ups area. Access is enforced by the parent session (`RequireParent`
 * in App.tsx and `requireParentSession` on the API), not by a PIN screen.
 */
export function ParentPage() {
  // The setup wizard lands here with ?tab=invites so "then add your kids" is
  // the next visible step.
  const [searchParams] = useSearchParams();
  const [tab, setTab] = React.useState(searchParams.get("tab") ?? "profiles");
  const [stats, setStats] = React.useState<FamilyStats | null>(null);
  const [statsLoading, setStatsLoading] = React.useState(true);
  const [statsError, setStatsError] = React.useState<string | null>(null);

  const loadStats = React.useCallback(async () => {
    setStatsLoading(true);
    setStatsError(null);
    try {
      setStats(await api.parentStats());
    } catch (err) {
      setStatsError(errorMessage(err));
    } finally {
      setStatsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadStats();
  }, [loadStats]);

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeading
        eyebrow="Grown-ups"
        title="Manage KidLab"
        description="Manage kids, send invites, edit lessons, read mentor logs, and see how the family is using KidLab."
      />

      <FamilyStatsCard
        stats={stats}
        loading={statsLoading}
        error={statsError}
        onRetry={() => void loadStats()}
      />

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="profiles">Kids</TabsTrigger>
          <TabsTrigger value="certificates">Certificates</TabsTrigger>
          <TabsTrigger value="stats">Stats</TabsTrigger>
          <TabsTrigger value="invites">Invites</TabsTrigger>
          <TabsTrigger value="lessons">Lessons</TabsTrigger>
          <TabsTrigger value="logs">Mentor logs</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="profiles">
          <ProfilesTab />
        </TabsContent>
        <TabsContent value="certificates">
          <CertificatesTab />
        </TabsContent>
        <TabsContent value="stats">
          <StatsTab
            stats={stats}
            loading={statsLoading}
            error={statsError}
            onRetry={() => void loadStats()}
          />
        </TabsContent>
        <TabsContent value="invites">
          <InvitesTab />
        </TabsContent>
        <TabsContent value="lessons">
          <LessonsTab />
        </TabsContent>
        <TabsContent value="logs">
          <LogsTab />
        </TabsContent>
        <TabsContent value="settings">
          <SettingsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
