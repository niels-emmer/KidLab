import * as React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, KeyRound, Lock, Mail, Sparkles } from "lucide-react";
import { api } from "@/lib/api";
import { useProfile } from "@/contexts/ProfileProvider";
import { ThemeToggle } from "@/contexts/ThemeProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FrontDoorBackdrop, Mascot } from "@/components/Art";
import { ReadAloud } from "@/components/ReadAloud";
import { getLastTier } from "@/lib/storage";

export function LoginScreen() {
  const { login } = useProfile();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;

  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [forgot, setForgot] = React.useState(false);
  const [resetName, setResetName] = React.useState("");
  const [resetSent, setResetSent] = React.useState(false);
  const [resetBusy, setResetBusy] = React.useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!username.trim() || !password) {
      setError("Type your username and password.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const state = await login(username.trim(), password);
      const target = state.account?.role === "parent" ? "/parent" : from && from !== "/" ? from : "/home";
      navigate(target, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't log in.");
    } finally {
      setSubmitting(false);
    }
  }

  async function sendReset(event: React.FormEvent) {
    event.preventDefault();
    if (!resetName.trim()) return;
    setResetBusy(true);
    try {
      await api.requestReset(resetName.trim());
    } catch {
      /* always show the same message */
    } finally {
      setResetBusy(false);
      setResetSent(true);
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip">
      <FrontDoorBackdrop tier={getLastTier() ?? "explorer"} />
      <header className="container relative z-10 flex items-center justify-between gap-3 py-4">
        <span className="flex items-center gap-2 text-xl font-extrabold tracking-tight">
          <span className="flex size-11 items-center justify-center rounded-2xl bg-accent-coral text-2xl shadow-[0_3px_0_hsl(var(--primary-strong))]">
            🧪
          </span>
          KidLab
        </span>
        <ThemeToggle className="bg-card/90 backdrop-blur-sm" />
      </header>

      <main className="container relative z-10 flex flex-1 items-center justify-center py-8 sm:py-12">
        <div className="w-full max-w-md">
          <div className="flex flex-col items-center text-center">
            <Mascot mood="hi" priority className="size-20 sm:size-24" />
            <div className="mt-2 inline-flex items-center gap-2 rounded-full border-2 border-border bg-card px-4 py-1.5 text-xs font-extrabold uppercase tracking-[0.14em] text-primary shadow-sticker">
              <Sparkles className="size-4" />
              Welcome back
            </div>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight">Log in to KidLab</h1>
            <div className="mt-2 flex items-center gap-2">
              <p className="text-[17px] font-medium text-foreground">
                Everyone logs in here — kids and grown-ups.
              </p>
              <ReadAloud compact text="Log in to KidLab. Type your username and password." />
            </div>
          </div>

          <form
            onSubmit={submit}
            className="mt-7 space-y-4 rounded-3xl border-2 border-border bg-card p-5 shadow-e2 sm:p-6"
          >
            <div className="space-y-2">
              <Label htmlFor="login-username" className="flex items-center gap-2">
                <KeyRound className="size-4" />
                Username
              </Label>
              <Input
                id="login-username"
                autoComplete="username"
                autoFocus
                className="h-14 text-lg"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. robin"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="login-password" className="flex items-center gap-2">
                <Lock className="size-4" />
                Password
              </Label>
              <Input
                id="login-password"
                type="password"
                autoComplete="current-password"
                className="h-14 text-lg"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Your password"
              />
            </div>

            {error ? (
              <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm font-semibold text-destructive">
                {error}
              </p>
            ) : null}

            <Button type="submit" className="w-full" size="kid" disabled={submitting}>
              {submitting ? "Logging in…" : "Log in"}
              <ArrowRight className="size-5" />
            </Button>

            <button
              type="button"
              onClick={() => {
                setForgot((v) => !v);
                setResetSent(false);
                setResetName(username);
              }}
              className="focus-ring w-full rounded-lg py-2 text-sm font-semibold text-muted-foreground hover:text-foreground"
            >
              Forgot your password?
            </button>
          </form>

          {forgot ? (
            <div className="mt-4 rounded-2xl border-2 border-border bg-card p-5">
              {resetSent ? (
                <p className="text-sm text-muted-foreground">
                  If that account has an email, a reset link is on its way. The link works once and
                  lasts one hour.
                </p>
              ) : (
                <form onSubmit={sendReset} className="space-y-3">
                  <p className="flex items-center gap-2 text-sm font-semibold">
                    <Mail className="size-4" />
                    We'll email a reset link to the address on your account.
                  </p>
                  <Input
                    aria-label="Username for password reset"
                    autoComplete="username"
                    value={resetName}
                    onChange={(e) => setResetName(e.target.value)}
                    placeholder="Your username"
                  />
                  <Button type="submit" variant="outline" className="w-full" disabled={resetBusy}>
                    {resetBusy ? "Sending…" : "Send reset link"}
                  </Button>
                  <p className="text-xs text-muted-foreground">
                    No email on your account? Ask your grown-up to set a new password for you.
                  </p>
                </form>
              )}
            </div>
          ) : null}

          <p className="mt-6 flex flex-wrap items-center justify-center gap-1 text-center text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1 rounded-full border-2 border-border bg-card px-4 py-2">
              Got an invite code?{" "}
              <Link to="/join" className="font-bold text-primary underline-offset-4 hover:underline">
                Join KidLab
              </Link>
            </span>
          </p>
        </div>
      </main>
    </div>
  );
}
