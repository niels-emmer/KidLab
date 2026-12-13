import * as React from "react";
import { Cpu, KeyRound, Loader2, Mail, Save, Server, Settings2, ShieldCheck, Trophy } from "lucide-react";
import { api, type ConfigSource, type ParentSettings } from "@/lib/api";
import { useProfile } from "@/contexts/ProfileProvider";
import { useToast } from "@/components/ui/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ErrorState, LoadingState } from "@/components/States";
import { PasswordLesson } from "@/components/PasswordLesson";
import { errorMessage } from "@/lib/utils";
import {
  AiSettingsDialog,
  EmailSettingsDialog,
  ServerSettingsDialog,
} from "@/pages/parent/SettingsDialogs";

function sourceLabel(source: ConfigSource): string {
  if (source === "settings") return "Set here";
  if (source === "env") return "From .env";
  return "Not set";
}

function SourceBadge({ source }: { source: ConfigSource }) {
  if (source === "settings") return <Badge variant="mint">Set here</Badge>;
  if (source === "env") return <Badge variant="secondary">From .env</Badge>;
  return <Badge variant="outline">Not set</Badge>;
}

export function SettingsTab() {
  const { toast } = useToast();
  const { account } = useProfile();
  const [settings, setSettings] = React.useState<ParentSettings | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [limit, setLimit] = React.useState("50");
  const [lessonLimit, setLessonLimit] = React.useState("3");
  const [saving, setSaving] = React.useState(false);
  const [savingLesson, setSavingLesson] = React.useState(false);
  const [savingBoard, setSavingBoard] = React.useState(false);

  const [aiOpen, setAiOpen] = React.useState(false);
  const [emailOpen, setEmailOpen] = React.useState(false);
  const [serverOpen, setServerOpen] = React.useState(false);

  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [validPassword, setValidPassword] = React.useState(false);
  const [savingPassword, setSavingPassword] = React.useState(false);
  const [passwordError, setPasswordError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.parentSettings();
      setSettings(data);
      setLimit(String(data.dailyAiLimitDefault));
      setLessonLimit(String(data.lessonQuestionsPerLesson));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  async function save() {
    const value = Number(limit);
    if (!Number.isFinite(value) || value < 0) {
      toast({ title: "Enter a valid daily limit", variant: "warning" });
      return;
    }
    setSaving(true);
    try {
      await api.updateParentSettings({ dailyAiLimitDefault: Math.round(value) });
      setSettings((prev) => (prev ? { ...prev, dailyAiLimitDefault: Math.round(value) } : prev));
      toast({ title: "Settings saved", variant: "success" });
    } catch (err) {
      toast({ title: "Couldn't save settings", description: errorMessage(err), variant: "error" });
    } finally {
      setSaving(false);
    }
  }

  async function saveLessonLimit() {
    const value = Number(lessonLimit);
    if (!Number.isFinite(value) || value < 3 || value > 10) {
      toast({ title: "Choose a number from 3 to 10", variant: "warning" });
      return;
    }
    setSavingLesson(true);
    try {
      const next = Math.round(value);
      await api.updateParentSettings({ lessonQuestionsPerLesson: next });
      setSettings((prev) => (prev ? { ...prev, lessonQuestionsPerLesson: next } : prev));
      toast({ title: "Lesson question limit saved", variant: "success" });
    } catch (err) {
      toast({ title: "Couldn't save the lesson limit", description: errorMessage(err), variant: "error" });
    } finally {
      setSavingLesson(false);
    }
  }

  async function toggleLeaderboard(next: boolean) {
    setSavingBoard(true);
    try {
      await api.updateParentSettings({ leaderboardEnabled: next });
      setSettings((prev) => (prev ? { ...prev, leaderboardEnabled: next } : prev));
      toast({
        title: next ? "Family board is on" : "Family board is off",
        description: next
          ? "Kids can compare points again. Their own score is always visible."
          : "Kids still see their own score and badges; other players are hidden.",
        variant: "success",
      });
    } catch (err) {
      toast({ title: "Couldn't change the family board", description: errorMessage(err), variant: "error" });
    } finally {
      setSavingBoard(false);
    }
  }

  async function changePassword(event: React.FormEvent) {
    event.preventDefault();
    setPasswordError(null);
    if (!currentPassword || !validPassword) {
      setPasswordError("Enter your current password and choose a stronger new one.");
      return;
    }
    setSavingPassword(true);
    try {
      await api.changePassword({ currentPassword, newPassword });
      toast({ title: "Password changed", variant: "success" });
      setCurrentPassword("");
      setNewPassword("");
      setValidPassword(false);
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : "Couldn't change the password.");
    } finally {
      setSavingPassword(false);
    }
  }

  if (loading) return <LoadingState label="Loading settings…" />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!settings) return null;

  const runtime = settings.runtime;
  const llm = runtime.llm;
  const email = runtime.email;
  const links = runtime.links;
  const server = runtime.server;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="space-y-4 rounded-xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center gap-2">
          <ShieldCheck className="size-5 text-primary" />
          <h3 className="font-bold">AI help</h3>
          <Badge variant={settings.llmConfigured ? "mint" : "secondary"}>
            {settings.llmConfigured ? "connected" : "offline mentor"}
          </Badge>
          <SourceBadge source={llm.source} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="default-limit">Default daily AI help limit</Label>
          <p className="text-xs text-muted-foreground">
            New profiles start with this many mentor requests per day.
          </p>
          <div className="flex gap-2">
            <Input
              id="default-limit"
              type="number"
              min={0}
              value={limit}
              onChange={(event) => setLimit(event.target.value)}
              className="max-w-[8rem]"
            />
            <Button onClick={() => void save()} disabled={saving}>
              {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
              Save
            </Button>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="lesson-question-limit">Lesson questions per lesson</Label>
          <p className="text-xs text-muted-foreground">
            Each lesson gives this many “Ask about this lesson” questions for its lifetime.
            The daily ceiling is {settings.lessonQuestionsDaily} for every profile.
          </p>
          <div className="flex gap-2">
            <Input
              id="lesson-question-limit"
              type="number"
              min={3}
              max={10}
              value={lessonLimit}
              onChange={(event) => setLessonLimit(event.target.value)}
              className="max-w-[8rem]"
            />
            <Button onClick={() => void saveLessonLimit()} disabled={savingLesson}>
              {savingLesson ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
              Save
            </Button>
          </div>
        </div>

        <div className="rounded-lg bg-muted p-3 text-sm">
          <p className="flex items-center gap-2 font-semibold">
            <Cpu className="size-4" />
            {settings.llmConfigured ? (
              <>
                LLM connected <Badge variant="mint">on</Badge>
              </>
            ) : (
              <>
                Offline mentor <Badge variant="secondary">no model</Badge>
              </>
            )}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {settings.llmConfigured
              ? `Using ${llm.model}${llm.provider ? ` on ${llm.provider}` : ""}.`
              : "Hints are rule-based and free until a provider and model are set here or in .env."}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Key: {llm.apiKeySet ? "set" : "not set"} · {sourceLabel(llm.apiKeySource)}
          </p>
        </div>

        <Button variant="outline" onClick={() => setAiOpen(true)}>
          <Settings2 className="size-4" />
          Configure AI provider
        </Button>
      </section>

      <section className="space-y-4 rounded-xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center gap-2">
          <Mail className="size-5 text-primary" />
          <h3 className="font-bold">Email &amp; links</h3>
          <Badge variant={settings.smtpConfigured ? "mint" : "secondary"}>
            {settings.smtpConfigured ? "SMTP on" : "email off"}
          </Badge>
          <SourceBadge source={email.source} />
        </div>

        <p className="text-sm text-muted-foreground">
          {settings.smtpConfigured
            ? `Invite and password-reset emails are sent through ${email.host} as ${email.from}.`
            : "Email is off. Invite codes still work in chat, and kids without email can have a password set here."}
        </p>
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <Server className="size-4" />
          Public link base: {links.configured ? links.value : "not set (invite links need one)"}
          <SourceBadge source={links.source} />
        </p>

        <Button variant="outline" onClick={() => setEmailOpen(true)}>
          <Settings2 className="size-4" />
          Configure email &amp; links
        </Button>
      </section>

      <section className="space-y-4 rounded-xl border border-border bg-card p-5 lg:col-span-2">
        <div className="flex flex-wrap items-center gap-2">
          <Server className="size-5 text-primary" />
          <h3 className="font-bold">Other server settings</h3>
          <Badge variant="secondary">apply immediately</Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          These normally come from .env. Set them here to finish an online setup without editing
          files on the server.
        </p>
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg bg-muted p-3">
            <dt className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Session</dt>
            <dd className="mt-1 font-extrabold">{server.sessionTtlDays} days</dd>
            <dd className="text-xs text-muted-foreground">
              Cookies: {server.cookieSecure} · proxy: {server.trustProxy === "env" ? ".env" : server.trustProxy}
            </dd>
          </div>
          <div className="rounded-lg bg-muted p-3">
            <dt className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Sandbox</dt>
            <dd className="mt-1 font-extrabold">{server.sandboxTimeoutMs} ms</dd>
            <dd className="text-xs text-muted-foreground">{server.sandboxMaxMemoryMb} MB memory</dd>
          </div>
          <div className="rounded-lg bg-muted p-3">
            <dt className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Rate limits</dt>
            <dd className="mt-1 font-extrabold">
              {server.rateLimitRunMax} run · {server.rateLimitMentorMax} AI
            </dd>
            <dd className="text-xs text-muted-foreground">per minute</dd>
          </div>
          <div className="rounded-lg bg-muted p-3">
            <dt className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Demo profiles</dt>
            <dd className="mt-1 font-extrabold">{server.demoProfiles ? "on" : "off"}</dd>
            <dd className="text-xs text-muted-foreground">fresh database only</dd>
          </div>
        </dl>
        <Button variant="outline" onClick={() => setServerOpen(true)}>
          <Settings2 className="size-4" />
          Configure other settings
        </Button>
      </section>

      <section className="space-y-4 rounded-xl border border-border bg-card p-5">
        <div className="flex items-center gap-2">
          <KeyRound className="size-5 text-primary" />
          <h3 className="font-bold">Change your password</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          Signed in as <span className="font-mono font-bold">{account?.username ?? "parent"}</span>.
        </p>

        <form onSubmit={changePassword} className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="current-password">Current password</Label>
            <Input
              id="current-password"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="new-password">New password</Label>
            <Input
              id="new-password"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
            />
          </div>
          <PasswordLesson
            password={newPassword}
            username={account?.username}
            onValidChange={setValidPassword}
          />
          {passwordError ? (
            <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm font-semibold text-destructive">
              {passwordError}
            </p>
          ) : null}
          <Button type="submit" disabled={savingPassword}>
            {savingPassword ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />}
            Change password
          </Button>
        </form>
      </section>

      <section className="space-y-3 rounded-xl border border-border bg-card p-5">
        <div className="flex items-center gap-2">
          <Trophy className="size-5 text-primary" />
          <h3 className="font-bold">Family board</h3>
          {settings.leaderboardEnabled ? <Badge variant="mint">on</Badge> : <Badge variant="secondary">off</Badge>}
        </div>
        <div className="space-y-3">
          <div className="max-w-prose space-y-1">
            <p className="font-semibold">Let kids see the family scoreboard</p>
            <p className="text-sm text-muted-foreground">
              On: kids compare weekly and all-time points, with names and avatars only. Off: each kid
              still sees their own score and badges, and other players are hidden. There are no ads,
              notifications, or “you will lose your points” warnings either way.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm font-bold text-muted-foreground">
              {savingBoard ? "Saving…" : settings.leaderboardEnabled ? "On" : "Off"}
            </span>
            <Switch
              checked={settings.leaderboardEnabled}
              disabled={savingBoard}
              onCheckedChange={(checked) => void toggleLeaderboard(checked)}
              aria-label="Show the family scoreboard"
            />
          </div>
        </div>
      </section>

      <AiSettingsDialog
        open={aiOpen}
        onOpenChange={setAiOpen}
        settings={settings}
        onSaved={() => void load()}
      />
      <EmailSettingsDialog
        open={emailOpen}
        onOpenChange={setEmailOpen}
        settings={settings}
        onSaved={() => void load()}
      />
      <ServerSettingsDialog
        open={serverOpen}
        onOpenChange={setServerOpen}
        settings={settings}
        onSaved={() => void load()}
      />
    </div>
  );
}
