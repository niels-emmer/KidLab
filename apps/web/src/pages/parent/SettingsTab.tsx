import * as React from "react";
import { Cpu, KeyRound, Loader2, Save, Server, ShieldCheck } from "lucide-react";
import { api, ApiError, setParentPin, type ParentSettings } from "@/lib/api";
import { useToast } from "@/components/ui/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ErrorState, LoadingState } from "@/components/States";
import { errorMessage } from "@/lib/utils";

const PIN_RE = /^[A-Za-z0-9]{4,20}$/;

export function SettingsTab({
  onPinChanged,
}: {
  onPinChanged?: (pinIsDefault: boolean) => void;
}) {
  const { toast } = useToast();
  const [settings, setSettings] = React.useState<ParentSettings | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [limit, setLimit] = React.useState("50");
  const [saving, setSaving] = React.useState(false);

  const [currentPin, setCurrentPin] = React.useState("");
  const [newPin, setNewPin] = React.useState("");
  const [confirmNewPin, setConfirmNewPin] = React.useState("");
  const [pinSaving, setPinSaving] = React.useState(false);
  const [pinError, setPinError] = React.useState<string | null>(null);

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

  async function changePin() {
    setPinError(null);
    if (!currentPin) {
      setPinError("Enter your current PIN.");
      return;
    }
    if (!PIN_RE.test(newPin)) {
      setPinError("The new PIN needs 4–20 letters or numbers.");
      return;
    }
    if (newPin !== confirmNewPin) {
      setPinError("The new PINs don't match.");
      return;
    }
    setPinSaving(true);
    try {
      await api.changeParentPin({ currentPin, newPin });
      // Keep this tab's cached PIN in step with the server, or every later
      // parent request would use the old value.
      setParentPin(newPin);
      setSettings((prev) => (prev ? { ...prev, pinIsDefault: false } : prev));
      onPinChanged?.(false);
      setCurrentPin("");
      setNewPin("");
      setConfirmNewPin("");
      toast({ title: "Parent PIN changed", variant: "success" });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setPinError("That current PIN is wrong.");
      } else {
        setPinError(errorMessage(err));
      }
    } finally {
      setPinSaving(false);
    }
  }

  if (loading) return <LoadingState label="Loading settings…" />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!settings) return null;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="space-y-4 rounded-xl border border-border bg-card p-5">
        <div className="flex items-center gap-2">
          <KeyRound className="size-5 text-primary" />
          <h3 className="font-bold">Change parent PIN</h3>
          {settings.pinIsDefault ? <Badge variant="warning">Demo default</Badge> : null}
        </div>
        <p className="text-sm text-muted-foreground">
          {settings.pinIsDefault
            ? "This is still the default 1234. Pick your own PIN before the kids guess it."
            : "Update the PIN that unlocks the Grown-ups area."}
        </p>

        <div className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="current-pin">Current PIN</Label>
            <Input
              id="current-pin"
              type="password"
              autoComplete="current-password"
              value={currentPin}
              onChange={(event) => setCurrentPin(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="new-pin">New PIN</Label>
            <Input
              id="new-pin"
              type="password"
              autoComplete="new-password"
              value={newPin}
              onChange={(event) => setNewPin(event.target.value)}
              placeholder="4–20 letters or numbers"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirm-new-pin">Type the new PIN again</Label>
            <Input
              id="confirm-new-pin"
              type="password"
              autoComplete="new-password"
              value={confirmNewPin}
              onChange={(event) => setConfirmNewPin(event.target.value)}
            />
          </div>
        </div>

        {pinError ? (
          <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm font-semibold text-destructive">
            {pinError}
          </p>
        ) : null}

        <Button onClick={() => void changePin()} disabled={pinSaving}>
          {pinSaving ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />}
          Change PIN
        </Button>
      </section>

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
            {settings.llmConfigured ? "LLM is configured" : "Using local hints only"}
          </p>
          <p className="mt-1 text-muted-foreground">
            {settings.llmConfigured
              ? `Model: ${settings.llmModel ?? "configured"}`
              : "No cloud model is set up, so the mentor gives offline, rule-based hints."}
          </p>
        </div>
      </section>

      <section className="space-y-3 rounded-xl border border-border bg-card p-5">
        <div className="flex items-center gap-2">
          <Server className="size-5 text-primary" />
          <h3 className="font-bold">Your data stays home</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          Profiles, projects, lessons, and mentor logs are stored on this home server. Nothing is
          sent to an external service unless a parent configures an LLM.
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          <Badge variant="secondary">Local database</Badge>
          <Badge variant="secondary">No analytics</Badge>
          <Badge variant={settings.pinEnabled ? "success" : "warning"}>
            {settings.pinEnabled ? "Parent PIN on" : "Parent PIN off"}
          </Badge>
        </div>
        {!settings.pinEnabled ? (
          <p className="rounded-lg bg-warning/10 p-3 text-sm text-foreground">
            A parent PIN isn't set yet. Ask whoever set up KidLab on the server to add one, so the
            Parent area is protected.
          </p>
        ) : null}
      </section>
    </div>
  );
}
