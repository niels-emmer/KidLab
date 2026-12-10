import * as React from "react";
import { KeyRound, Lock, LockOpen, Shield, X } from "lucide-react";
import { api, ApiError, getParentPin, setParentPin } from "@/lib/api";
import { PageHeading } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LoadingState } from "@/components/States";
import { ProfilesTab } from "@/pages/parent/ProfilesTab";
import { LessonsTab } from "@/pages/parent/LessonsTab";
import { LogsTab } from "@/pages/parent/LogsTab";
import { SettingsTab } from "@/pages/parent/SettingsTab";

export function ParentPage() {
  const [authed, setAuthed] = React.useState(false);
  const [checking, setChecking] = React.useState(true);
  const [pin, setPin] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [tab, setTab] = React.useState("profiles");
  const [pinIsDefault, setPinIsDefault] = React.useState(false);
  const [bannerDismissed, setBannerDismissed] = React.useState(false);

  React.useEffect(() => {
    const stored = getParentPin();
    if (!stored) {
      setChecking(false);
      return;
    }
    let cancelled = false;
    api
      .parentSettings()
      .then((settings) => {
        if (!cancelled) {
          setAuthed(true);
          setPinIsDefault(settings.pinIsDefault);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setParentPin(null);
          setAuthed(false);
        }
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!pin.trim()) {
      setError("Enter the parent PIN to continue.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const result = await api.parentLogin(pin.trim());
      if (result.ok) {
        setParentPin(pin.trim());
        setAuthed(true);
        setPin("");
        api
          .parentSettings()
          .then((settings) => setPinIsDefault(settings.pinIsDefault))
          .catch(() => {
            /* the dashboard still works without the banner state */
          });
      } else {
        setError("That PIN didn't work. Try again.");
      }
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        setError("That PIN didn't work. Try again.");
      } else {
        setError(err instanceof Error ? err.message : "Couldn't unlock the Parent area.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  function lock() {
    setParentPin(null);
    setAuthed(false);
    setPin("");
  }

  if (checking) return <LoadingState label="Checking your access…" />;

  if (!authed) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center py-10">
        <div className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-primary/12 text-primary">
          <Shield className="size-7" />
        </div>
        <h1 className="text-2xl font-black tracking-tight">Parent area</h1>
        <p className="mt-1 text-center text-sm text-muted-foreground">
          Enter your PIN to manage profiles, lessons, and mentor logs. This area is protected so
          only grown-ups can change settings.
        </p>

        <form onSubmit={submit} className="mt-6 w-full space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="space-y-2">
            <Label htmlFor="parent-pin" className="flex items-center gap-2">
              <KeyRound className="size-4" />
              Parent PIN
            </Label>
            <Input
              id="parent-pin"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              value={pin}
              onChange={(event) => setPin(event.target.value)}
              placeholder="Enter PIN"
              aria-describedby={error ? "pin-error" : undefined}
            />
          </div>
          {error ? (
            <p id="pin-error" role="alert" className="text-sm font-medium text-destructive">
              {error}
            </p>
          ) : null}
          <Button type="submit" className="w-full" disabled={submitting}>
            <LockOpen className="size-4" />
            {submitting ? "Unlocking…" : "Unlock"}
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            Forgot the PIN? It's set on your family's home server.
          </p>
        </form>
      </div>
    );
  }

  return (
    <div>
      <PageHeading
        eyebrow="Grown-ups only"
        title="Parent dashboard"
        description="Manage learners, lessons, and see how the AI mentor is being used."
        actions={
          <Button variant="outline" onClick={lock}>
            <Lock className="size-4" />
            Lock
          </Button>
        }
      />

      {pinIsDefault && !bannerDismissed ? (
        <div className="mb-5 flex flex-col gap-3 rounded-2xl border-2 border-warning/40 bg-warning/10 p-4 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-warning/20 text-warning">
              <KeyRound className="size-5" />
            </span>
            <p className="min-w-0 text-sm font-semibold text-foreground">
              Your parent PIN is still the demo default <span className="font-mono">1234</span>.
              Change it so the kids can't guess it.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button variant="outline" className="flex-1 sm:flex-none" onClick={() => setTab("settings")}>
              Change PIN
            </Button>
            <button
              type="button"
              aria-label="Dismiss this notice"
              onClick={() => setBannerDismissed(true)}
              className="focus-ring flex size-11 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-card"
            >
              <X className="size-5" />
            </button>
          </div>
        </div>
      ) : null}

      <div className="mb-5 rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
        <p className="font-semibold text-foreground">All of this data stays on your home server.</p>
        <p className="mt-1">
          Profiles, projects, lessons, and mentor conversations are stored locally. Nothing is sent
          to an external service unless an LLM is configured on the server.
        </p>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="grid h-auto w-full grid-cols-2 gap-1 [&>button]:min-h-14 sm:inline-flex sm:h-14 sm:w-auto">
          <TabsTrigger value="profiles">Profiles</TabsTrigger>
          <TabsTrigger value="lessons">Lessons</TabsTrigger>
          <TabsTrigger value="logs">AI Mentor logs</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="profiles">
          <ProfilesTab />
        </TabsContent>
        <TabsContent value="lessons">
          <LessonsTab />
        </TabsContent>
        <TabsContent value="logs">
          <LogsTab />
        </TabsContent>
        <TabsContent value="settings">
          <SettingsTab onPinChanged={setPinIsDefault} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
