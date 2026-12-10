import * as React from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Check, KeyRound, Loader2, ShieldCheck } from "lucide-react";
import { api } from "@/lib/api";
import { useProfile } from "@/contexts/ProfileProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Byte } from "@/components/Byte";
import { PasswordLesson } from "@/components/PasswordLesson";
import { ReadAloud } from "@/components/ReadAloud";

/**
 * First run: create the one `parent` account. Kids join later through invites,
 * which keeps the product invite-only from the very first child.
 */
export function SetupWizard() {
  const navigate = useNavigate();
  const { refresh } = useProfile();
  const [password, setPassword] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [valid, setValid] = React.useState(false);
  const [showErrors, setShowErrors] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const confirmIssue =
    !confirm ? "Type the password again." : confirm !== password ? "The two passwords don't match." : null;

  async function finish(event: React.FormEvent) {
    event.preventDefault();
    setShowErrors(true);
    if (!valid || confirmIssue) return;
    setSubmitting(true);
    setError(null);
    try {
      await api.setup(password);
      await refresh();
      navigate("/parent", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not finish setup.");
      setSubmitting(false);
    }
  }

  return (
    <div className="sunny-shell relative flex min-h-screen flex-col overflow-x-clip">
      <header className="container flex items-center justify-between gap-3 py-4">
        <span className="flex items-center gap-2 text-xl font-extrabold tracking-tight">
          <span className="flex size-11 items-center justify-center rounded-2xl bg-accent-coral text-2xl shadow-[0_3px_0_hsl(var(--primary-strong))]">
            🧪
          </span>
          KidLab
        </span>
        <span className="inline-flex items-center gap-2 rounded-full border-2 border-border bg-card px-3 py-1.5 text-xs font-extrabold uppercase tracking-[0.12em] text-primary">
          <ShieldCheck className="size-4" />
          First-time setup
        </span>
      </header>

      <main className="container flex flex-1 items-center justify-center py-8 sm:py-12">
        <form
          onSubmit={finish}
          className="w-full max-w-lg rounded-[28px] border-[3px] border-border bg-card p-5 shadow-[0_6px_0_hsl(var(--secondary))] sm:p-8"
        >
          <div className="flex flex-col items-center text-center">
            <Byte className="size-20" />
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight">Make the grown-ups account</h1>
            <div className="mt-1 flex items-center gap-2">
              <p className="text-[15px] text-muted-foreground">
                This is the only grown-up account. You'll use it to invite kids.
              </p>
              <ReadAloud compact text="Make the grown-ups account. Choose a password you will remember." />
            </div>
          </div>

          <div className="mt-6 space-y-3">
            <div className="space-y-2">
              <Label htmlFor="setup-password" className="flex items-center gap-2">
                <KeyRound className="size-4" />
                Parent password
              </Label>
              <Input
                id="setup-password"
                type="password"
                autoComplete="new-password"
                autoFocus
                className="h-14 text-lg"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="A password you can remember"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="setup-confirm">Type it again</Label>
              <Input
                id="setup-confirm"
                type="password"
                autoComplete="new-password"
                className="h-14 text-lg"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="Same password"
                aria-invalid={showErrors && Boolean(confirmIssue)}
              />
              {showErrors && confirmIssue ? (
                <p role="alert" className="text-sm font-semibold text-destructive">
                  {confirmIssue}
                </p>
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
            Create grown-ups account
            <ArrowRight className="size-5" />
          </Button>
          <p className="mt-3 text-center text-xs text-muted-foreground">
            Your username will be <span className="font-mono font-bold">parent</span>. Kids join with
            an invite code or email.
          </p>
        </form>
      </main>
    </div>
  );
}
