import * as React from "react";
import { Cpu, KeyRound, Loader2, Mail, Save, Server, ShieldCheck, Trophy } from "lucide-react";
import { api, type ParentSettings } from "@/lib/api";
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

export function SettingsTab() {
  const { toast } = useToast();
  const { account } = useProfile();
  const [settings, setSettings] = React.useState<ParentSettings | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [limit, setLimit] = React.useState("50");
  const [saving, setSaving] = React.useState(false);
  const [savingBoard, setSavingBoard] = React.useState(false);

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

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="space-y-4 rounded-xl border border-border bg-card p-5">
        <div className="flex items-center gap-2">
          <ShieldCheck className="size-5 text-primary" />
          <h3 className="font-bold">AI help</h3>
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

        <div className="rounded-lg bg-muted p-3 text-sm">
          <p className="flex items-center gap-2 font-semibold">
            <Cpu className="size-4" />
            {settings.llmConfigured ? (
              <>
                LLM connected <Badge variant="mint">on</Badge>
              </>
            ) : (
              <>
                Offline mentor <Badge variant="secondary">no LLM key</Badge>
              </>
            )}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {settings.llmConfigured
              ? `Using ${settings.llmModel ?? "the configured model"}.`
              : "Hints are rule-based and free. Add LLM_API_KEY and LLM_MODEL to enable a model."}
          </p>
        </div>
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

      <section className="space-y-3 rounded-xl border border-border bg-card p-5 lg:col-span-2">
        <div className="flex items-center gap-2">
          <Trophy className="size-5 text-primary" />
          <h3 className="font-bold">Family board</h3>
          {settings.leaderboardEnabled ? <Badge variant="mint">on</Badge> : <Badge variant="secondary">off</Badge>}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4">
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

      <section className="space-y-3 rounded-xl border border-border bg-card p-5 lg:col-span-2">
        <div className="flex items-center gap-2">
          <Mail className="size-5 text-primary" />
          <h3 className="font-bold">Email &amp; links</h3>
          {settings.smtpConfigured ? <Badge variant="mint">SMTP on</Badge> : <Badge variant="secondary">SMTP off</Badge>}
        </div>
        <p className="text-sm text-muted-foreground">
          {settings.smtpConfigured
            ? "Invite and password-reset emails are sent through your configured SMTP server."
            : "Email is off. Invite codes still work in chat, and kids without email can have a password set here."}
        </p>
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <Server className="size-4" />
          Public link base: {settings.appUrlConfigured ? "configured" : "not set (set APP_URL for email links)"}
        </p>
      </section>
    </div>
  );
}
