import * as React from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowRight, KeyRound, Loader2, Sparkles, UserRound } from "lucide-react";
import { api, type InvitePreview } from "@/lib/api";
import { useProfile } from "@/contexts/ProfileProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Byte } from "@/components/Byte";
import { PasswordLesson } from "@/components/PasswordLesson";
import { ErrorState, LoadingState } from "@/components/States";

export function JoinPage() {
  const { code } = useParams<{ code?: string }>();
  const navigate = useNavigate();
  const { refresh } = useProfile();

  const [manualCode, setManualCode] = React.useState("");
  const [preview, setPreview] = React.useState<InvitePreview | null>(null);
  const [loading, setLoading] = React.useState(Boolean(code));
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [valid, setValid] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!code) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    api
      .previewInvite(code)
      .then((next) => {
        if (!cancelled) setPreview(next);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : "That invite isn't valid.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [code]);

  async function accept(event: React.FormEvent) {
    event.preventDefault();
    if (!code || !valid || !username.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      await api.acceptInvite(code, username.trim().toLowerCase(), password);
      await refresh();
      navigate("/home", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not join.");
      setSubmitting(false);
    }
  }

  if (!code) {
    return (
      <div className="sunny-shell flex min-h-screen items-center justify-center px-4">
        <div className="w-full max-w-md rounded-3xl border-[3px] border-border bg-card p-6 shadow-e2">
          <div className="flex flex-col items-center text-center">
            <Byte className="size-20" />
            <h1 className="mt-2 text-2xl font-extrabold">Join KidLab</h1>
            <p className="mt-1 text-[15px] text-muted-foreground">
              Type the invite code your grown-up gave you.
            </p>
          </div>
          <form
            className="mt-5 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const clean = manualCode.trim();
              if (clean) navigate(`/join/${encodeURIComponent(clean)}`);
            }}
          >
            <Input
              autoFocus
              className="h-14 text-center text-lg font-mono tracking-widest"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="XXXX-XXXX-XXXX"
              aria-label="Invite code"
            />
            <Button type="submit" className="w-full" size="kid">
              Continue
              <ArrowRight className="size-5" />
            </Button>
          </form>
        </div>
      </div>
    );
  }

  if (loading) return <LoadingState label="Checking your invite…" className="min-h-screen" />;
  if (loadError || !preview) {
    return (
      <div className="sunny-shell flex min-h-screen items-center justify-center px-4">
        <ErrorState title="That invite isn't valid" message={loadError ?? "Ask your grown-up for a new code."} />
      </div>
    );
  }

  return (
    <div className="sunny-shell flex min-h-screen items-center justify-center px-4 py-10">
      <form
        onSubmit={accept}
        className="w-full max-w-lg rounded-[28px] border-[3px] border-border bg-card p-5 shadow-[0_6px_0_hsl(var(--secondary))] sm:p-7"
      >
        <div className="flex flex-col items-center text-center">
          <span className="flex size-20 items-center justify-center rounded-full bg-accent-mint-soft text-5xl" aria-hidden>
            {preview.avatar}
          </span>
          <div className="mt-3 inline-flex items-center gap-2 rounded-full border-2 border-border bg-card px-3 py-1 text-xs font-extrabold uppercase tracking-[0.12em] text-primary">
            <Sparkles className="size-4" />
            You're invited
          </div>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight">Hi {preview.name}!</h1>
          <Badge variant={preview.tier === "explorer" ? "mint" : "grape"}>
            {preview.tier === "explorer" ? "🌱 Explorer" : "🔧 Builder"}
          </Badge>
          {preview.claim ? (
            <p className="mt-2 text-sm text-muted-foreground">
              This claims your existing KidLab work. Pick a username and password to keep it.
            </p>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">Pick a username and a password you can remember.</p>
          )}
        </div>

        <div className="mt-5 space-y-3">
          <div className="space-y-2">
            <Label htmlFor="join-username" className="flex items-center gap-2">
              <UserRound className="size-4" />
              Username
            </Label>
            <Input
              id="join-username"
              autoComplete="username"
              className="h-14 text-lg"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. robin"
            />
            <p className="text-xs text-muted-foreground">
              3–20 letters, numbers, dashes, or underscores. You'll log in with this.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="join-password" className="flex items-center gap-2">
              <KeyRound className="size-4" />
              Password
            </Label>
            <Input
              id="join-password"
              type="password"
              autoComplete="new-password"
              className="h-14 text-lg"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
        </div>

        <div className="mt-4">
          <PasswordLesson
            password={password}
            username={username}
            name={preview.name}
            email={preview.emailHint ?? undefined}
            onValidChange={setValid}
          />
        </div>

        {error ? (
          <p role="alert" className="mt-4 rounded-xl bg-destructive/10 p-3 text-sm font-semibold text-destructive">
            {error}
          </p>
        ) : null}

        <Button type="submit" size="kid" className="mt-5 w-full" disabled={submitting || !username.trim() || !valid}>
          {submitting ? <Loader2 className="size-5 animate-spin" /> : <Sparkles className="size-5" />}
          Join KidLab
        </Button>
      </form>
    </div>
  );
}
