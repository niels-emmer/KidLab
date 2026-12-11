import * as React from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, KeyRound, Loader2, ShieldCheck } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useProfile } from "@/contexts/ProfileProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FrontDoorBackdrop, Mascot } from "@/components/Art";
import { getLastTier } from "@/lib/storage";
import { PasswordLesson } from "@/components/PasswordLesson";
import { ReadAloud } from "@/components/ReadAloud";

/**
 * First run: prove you can see the server (setup token), create the one
 * `parent` account, then invite kids. The token is never returned by the API or
 * shown in the browser — it exists in the server log / installer output.
 */
export function SetupWizard() {
  const navigate = useNavigate();
  const { refresh } = useProfile();
  const [step, setStep] = React.useState<"token" | "account">("token");
  const [setupToken, setSetupToken] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [valid, setValid] = React.useState(false);
  const [showErrors, setShowErrors] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const confirmIssue =
    !confirm ? "Type the password again." : confirm !== password ? "The two passwords don't match." : null;

  function continueToAccount(event: React.FormEvent) {
    event.preventDefault();
    if (!setupToken.trim()) {
      setError("Type the setup token from the server log or the installer.");
      return;
    }
    setError(null);
    setShowErrors(false);
    setStep("account");
  }

  async function finish(event: React.FormEvent) {
    event.preventDefault();
    setShowErrors(true);
    if (!valid || confirmIssue) return;
    setSubmitting(true);
    setError(null);
    try {
      await api.setup(password, setupToken.trim());
      await refresh();
      // Land on Invites so the next step is adding the first kid.
      navigate("/parent?tab=invites", { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setStep("token");
        setError(
          "That setup token didn't match. Find the latest one in the server log or the installer output — it changes if the server restarts before setup.",
        );
      } else {
        setError(err instanceof Error ? err.message : "Could not finish setup.");
      }
      setSubmitting(false);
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
        <span className="inline-flex items-center gap-2 rounded-full border-2 border-border bg-card px-3 py-1.5 text-xs font-extrabold uppercase tracking-[0.12em] text-primary">
          <ShieldCheck className="size-4" />
          First-time setup
        </span>
      </header>

      <main className="container relative z-10 flex flex-1 items-center justify-center py-8 sm:py-12">
        {step === "token" ? (
          <form
            onSubmit={continueToAccount}
            className="w-full max-w-lg rounded-[28px] border-[3px] border-border bg-card p-5 shadow-[0_6px_0_hsl(var(--secondary))] sm:p-8"
          >
            <div className="flex flex-col items-center text-center">
              <Mascot mood="hi" className="size-20" />
              <p className="mt-2 text-xs font-extrabold uppercase tracking-[0.14em] text-muted-foreground">
                Step 1 of 2
              </p>
              <h1 className="mt-1 text-2xl font-extrabold tracking-tight">Find the setup token</h1>
              <div className="mt-1 flex items-center gap-2">
                <p className="text-[15px] text-muted-foreground">
                  Look in the server log, or in the window where the installer ran. It is a short
                  code with dashes, like <span className="font-mono font-bold">7K2M-9QXA-…</span>.
                </p>
                <ReadAloud
                  compact
                  text="Find the setup token in the server log or the installer window. Type it here."
                />
              </div>
            </div>

            <div className="mt-6 space-y-2">
              <Label htmlFor="setup-token" className="flex items-center gap-2">
                <KeyRound className="size-4" />
                Setup token
              </Label>
              <Input
                id="setup-token"
                type="text"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                autoFocus
                className="h-14 font-mono text-lg tracking-[0.12em]"
                value={setupToken}
                onChange={(e) => setSetupToken(e.target.value)}
                placeholder="XXXX-XXXX-XXXX-XXXX"
              />
              <p className="text-xs text-muted-foreground">
                This proves you can see the server. It disappears after setup and is never shown
                on this page.
              </p>
            </div>

            {error ? (
              <p role="alert" className="mt-4 rounded-xl bg-destructive/10 p-3 text-sm font-semibold text-destructive">
                {error}
              </p>
            ) : null}

            <Button type="submit" size="kid" className="mt-5 w-full">
              Continue
              <ArrowRight className="size-5" />
            </Button>
          </form>
        ) : (
          <form
            onSubmit={finish}
            className="w-full max-w-lg rounded-[28px] border-[3px] border-border bg-card p-5 shadow-[0_6px_0_hsl(var(--secondary))] sm:p-8"
          >
            <div className="flex flex-col items-center text-center">
              <Mascot mood="hi" className="size-20" />
              <p className="mt-2 text-xs font-extrabold uppercase tracking-[0.14em] text-muted-foreground">
                Step 2 of 2
              </p>
              <h1 className="mt-1 text-2xl font-extrabold tracking-tight">Make the grown-ups account</h1>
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

            <div className="mt-5 flex flex-col gap-2 sm:flex-row-reverse">
              <Button type="submit" size="kid" className="w-full sm:flex-1" disabled={submitting}>
                {submitting ? <Loader2 className="size-5 animate-spin" /> : <Check className="size-5" />}
                Create grown-ups account
                <ArrowRight className="size-5" />
              </Button>
              <Button
                type="button"
                size="kid"
                variant="secondary"
                className="w-full sm:w-auto"
                disabled={submitting}
                onClick={() => {
                  setError(null);
                  setStep("token");
                }}
              >
                <ArrowLeft className="size-5" />
                Back
              </Button>
            </div>
            <p className="mt-3 text-center text-xs text-muted-foreground">
              Your username will be <span className="font-mono font-bold">parent</span>. Next you'll
              invite your kids.
            </p>
          </form>
        )}
      </main>
    </div>
  );
}
