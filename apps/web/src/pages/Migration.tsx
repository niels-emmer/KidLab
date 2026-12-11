import * as React from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Check, Copy, KeyRound, Loader2, ShieldCheck } from "lucide-react";
import { api } from "@/lib/api";
import { useProfile } from "@/contexts/ProfileProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FrontDoorBackdrop, Mascot } from "@/components/Art";
import { getLastTier } from "@/lib/storage";
import { PasswordLesson } from "@/components/PasswordLesson";

interface Claim {
  profileId: string;
  name: string;
  avatar: string;
  tier: string;
  code: string;
  expiresAt: string;
}

/**
 * Upgrade path for an install created before accounts existed. The old parent
 * PIN proves control once; each existing learner gets a claim code.
 */
export function MigrationScreen() {
  const navigate = useNavigate();
  const { refresh } = useProfile();
  const [pin, setPin] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [valid, setValid] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [claims, setClaims] = React.useState<Claim[] | null>(null);
  const [copied, setCopied] = React.useState<string | null>(null);

  const confirmIssue =
    !confirm ? "Type the password again." : confirm !== password ? "The two passwords don't match." : null;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!pin || !valid || confirmIssue) {
      setError(!pin ? "Enter your old parent PIN." : null);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const result = await api.migrate(pin, password);
      await refresh();
      setClaims(result.claims);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upgrade this install.");
    } finally {
      setSubmitting(false);
    }
  }

  async function copy(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(code);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      /* clipboard may be blocked; the code is still visible */
    }
  }

  if (claims) {
    return (
      <div className="relative flex min-h-screen flex-col overflow-x-clip">
        <FrontDoorBackdrop tier={getLastTier() ?? "explorer"} />
        <main className="container relative z-10 flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-lg rounded-[28px] border-[3px] border-border bg-card p-5 shadow-[0_6px_0_hsl(var(--secondary))] sm:p-8">
            <div className="flex flex-col items-center text-center">
              <Mascot mood="happy" className="size-20" />
              <h1 className="mt-2 text-2xl font-extrabold tracking-tight">You're upgraded!</h1>
              <p className="mt-1 text-[15px] text-muted-foreground">
                Give each child their own code. They use it once to pick a username and password.
              </p>
            </div>

            {claims.length === 0 ? (
              <p className="mt-5 rounded-xl bg-muted p-4 text-center text-sm text-muted-foreground">
                There were no learner profiles to claim. Add kids with an invite from the Grown-ups area.
              </p>
            ) : (
              <ul className="mt-5 space-y-3">
                {claims.map((claim) => (
                  <li
                    key={claim.profileId}
                    className="flex items-center gap-3 rounded-2xl border-2 border-border p-3"
                  >
                    <span className="text-2xl" aria-hidden>
                      {claim.avatar}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-extrabold">{claim.name}</p>
                      <p className="font-mono text-sm tracking-wider">{claim.code}</p>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => void copy(claim.code)}>
                      {copied === claim.code ? <Check className="size-4" /> : <Copy className="size-4" />}
                      {copied === claim.code ? "Copied" : "Copy"}
                    </Button>
                  </li>
                ))}
              </ul>
            )}

            <Button size="kid" className="mt-6 w-full" onClick={() => navigate("/parent", { replace: true })}>
              Go to Grown-ups
              <ArrowRight className="size-5" />
            </Button>
            <p className="mt-3 text-center text-xs text-muted-foreground">
              You can make a new claim code later from Grown-ups → Kids if one is lost.
            </p>
          </div>
        </main>
      </div>
    );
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
        <span className="inline-flex items-center gap-2 rounded-full border-2 border-border bg-card px-3 py-1.5 text-xs font-extrabold uppercase tracking-[0.12em] text-primary">
          <ShieldCheck className="size-4" />
          Upgrade
        </span>
      </header>

      <main className="container relative z-10 flex flex-1 items-center justify-center py-8">
        <form
          onSubmit={submit}
          className="w-full max-w-lg rounded-[28px] border-[3px] border-border bg-card p-5 shadow-[0_6px_0_hsl(var(--secondary))] sm:p-8"
        >
          <div className="flex flex-col items-center text-center">
            <Mascot mood="hi" className="size-20" />
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight">Add real logins</h1>
            <p className="mt-1 text-[15px] text-muted-foreground">
              KidLab now uses usernames and passwords. Enter your old parent PIN once, then choose a
              new parent password.
            </p>
          </div>

          <div className="mt-6 space-y-3">
            <div className="space-y-2">
              <Label htmlFor="migrate-pin" className="flex items-center gap-2">
                <KeyRound className="size-4" />
                Old parent PIN
              </Label>
              <Input
                id="migrate-pin"
                type="password"
                autoComplete="off"
                className="h-14 text-lg"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="Your old PIN"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="migrate-password">New parent password</Label>
              <Input
                id="migrate-password"
                type="password"
                autoComplete="new-password"
                className="h-14 text-lg"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="A password you can remember"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="migrate-confirm">Type it again</Label>
              <Input
                id="migrate-confirm"
                type="password"
                autoComplete="new-password"
                className="h-14 text-lg"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
              {confirmIssue && confirm ? (
                <p className="text-sm font-semibold text-destructive">{confirmIssue}</p>
              ) : null}
            </div>
          </div>

          <div className="mt-4">
            <PasswordLesson password={password} username="parent" onValidChange={setValid} />
          </div>

          {error ? (
            <p role="alert" className="mt-4 rounded-xl bg-destructive/10 p-3 text-sm font-semibold text-destructive">
              {error}
            </p>
          ) : null}

          <Button type="submit" size="kid" className="mt-5 w-full" disabled={submitting}>
            {submitting ? <Loader2 className="size-5 animate-spin" /> : <Check className="size-5" />}
            Upgrade KidLab
          </Button>
        </form>
      </main>
    </div>
  );
}
