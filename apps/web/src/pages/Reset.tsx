import * as React from "react";
import { Link, useParams } from "react-router-dom";
import { Check, KeyRound, Loader2 } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Byte } from "@/components/Byte";
import { PasswordLesson } from "@/components/PasswordLesson";

export function ResetPage() {
  const { token } = useParams<{ token: string }>();
  const [password, setPassword] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [valid, setValid] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState(false);

  const confirmIssue =
    !confirm ? null : confirm !== password ? "The two passwords don't match." : null;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!token || !valid || confirmIssue) return;
    setSubmitting(true);
    setError(null);
    try {
      await api.resetPassword(token, password);
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "That reset link didn't work.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="sunny-shell flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg rounded-[28px] border-[3px] border-border bg-card p-5 shadow-[0_6px_0_hsl(var(--secondary))] sm:p-8">
        <div className="flex flex-col items-center text-center">
          <Byte state={done ? "cheer" : "idle"} className="size-20" />
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight">
            {done ? "Password changed!" : "Choose a new password"}
          </h1>
          {done ? (
            <p className="mt-1 text-[15px] text-muted-foreground">
              You can log in with your new password now.
            </p>
          ) : (
            <p className="mt-1 text-[15px] text-muted-foreground">
              Pick something you can remember. Everyone else has been logged out for safety.
            </p>
          )}
        </div>

        {done ? (
          <Button asChild size="kid" className="mt-6 w-full">
            <Link to="/">Go to login</Link>
          </Button>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-3">
            <div className="space-y-2">
              <Label htmlFor="reset-password" className="flex items-center gap-2">
                <KeyRound className="size-4" />
                New password
              </Label>
              <Input
                id="reset-password"
                type="password"
                autoComplete="new-password"
                autoFocus
                className="h-14 text-lg"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="reset-confirm">Type it again</Label>
              <Input
                id="reset-confirm"
                type="password"
                autoComplete="new-password"
                className="h-14 text-lg"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                aria-invalid={Boolean(confirmIssue)}
              />
              {confirmIssue ? (
                <p role="alert" className="text-sm font-semibold text-destructive">
                  {confirmIssue}
                </p>
              ) : null}
            </div>

            <PasswordLesson password={password} onValidChange={setValid} />

            {error ? (
              <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm font-semibold text-destructive">
                {error}
              </p>
            ) : null}

            <Button type="submit" size="kid" className="w-full" disabled={submitting || !valid || Boolean(confirmIssue)}>
              {submitting ? <Loader2 className="size-5 animate-spin" /> : <Check className="size-5" />}
              Save new password
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
