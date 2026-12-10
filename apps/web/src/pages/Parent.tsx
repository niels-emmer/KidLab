import * as React from "react";
import { PageHeading } from "@/components/AppShell";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ProfilesTab } from "@/pages/parent/ProfilesTab";
import { InvitesTab } from "@/pages/parent/InvitesTab";
import { LessonsTab } from "@/pages/parent/LessonsTab";
import { LogsTab } from "@/pages/parent/LogsTab";
import { SettingsTab } from "@/pages/parent/SettingsTab";

/**
 * The Grown-ups area. Access is enforced by the parent session (`RequireParent`
 * in App.tsx and `requireParentSession` on the API), not by a PIN screen.
 */
export function ParentPage() {
  const [tab, setTab] = React.useState("profiles");

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeading
        eyebrow="Grown-ups"
        title="Manage KidLab"
        description="Manage kids, send invites, edit lessons, and read mentor logs."
      />

      <div className="mb-5 rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
        <p className="font-semibold text-foreground">All of this data stays on your home server.</p>
        <p className="mt-1">
          Kids log in with their own username and password. To do grown-up work, ask them to log out
          first, then log in as <span className="font-mono font-bold">parent</span>.
        </p>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="profiles">Kids</TabsTrigger>
          <TabsTrigger value="invites">Invites</TabsTrigger>
          <TabsTrigger value="lessons">Lessons</TabsTrigger>
          <TabsTrigger value="logs">Mentor logs</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="profiles">
          <ProfilesTab />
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
