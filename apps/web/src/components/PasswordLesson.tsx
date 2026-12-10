import * as React from "react";
import { Check, ShieldCheck, X } from "lucide-react";
import { api, type PasswordCheck } from "@/lib/api";
import { cn } from "@/lib/utils";

interface PasswordLessonProps {
  password: string;
  username?: string;
  name?: string;
  email?: string;
  onValidChange?: (valid: boolean) => void;
}

/**
 * Live, kid-level password coaching. The rules come from the server
 * (`POST /api/auth/password/check`) so the browser and the API can never drift
 * on what counts as a good password.
 */
export function PasswordLesson({ password, username, name, email, onValidChange }: PasswordLessonProps) {
  const [state, setState] = React.useState<PasswordCheck | null>(null);
  const [checking, setChecking] = React.useState(false);
  const callback = React.useRef(onValidChange);
  callback.current = onValidChange;

  React.useEffect(() => {
    if (!password) {
      setState(null);
      callback.current?.(false);
      return;
    }
    let cancelled = false;
    setChecking(true);
    const timer = setTimeout(() => {
      api
        .checkPassword({ password, username, name, email })
        .then((next) => {
          if (cancelled) return;
          setState(next);
          callback.current?.(next.ok);
        })
        .catch(() => {
          /* offline: the server still enforces on submit */
        })
        .finally(() => {
          if (!cancelled) setChecking(false);
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [password, username, name, email]);

  if (!password) {
    return (
      <div className="rounded-xl border border-border bg-muted/60 p-3 text-sm text-muted-foreground">
        Pick a password you can remember. A short sentence with a few words works great — like
        <span className="font-mono"> blue-frog-jumps </span>.
      </div>
    );
  }

  return (
    <div className="space-y-2 rounded-xl border border-border bg-card p-3" aria-live="polite">
      <p className="flex items-center gap-2 text-sm font-extrabold">
        <ShieldCheck className="size-4 text-primary" />
        {state?.ok ? "Great password! 🎉" : "Let's make it stronger"}
        {checking ? <span className="text-xs font-normal text-muted-foreground">checking…</span> : null}
      </p>
      <ul className="space-y-1.5">
        {(state?.issues ?? []).map((rule) => (
          <li key={rule.id} className="flex items-start gap-2 text-sm">
            <span
              className={cn(
                "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full",
                rule.passed ? "bg-success/15 text-success" : "bg-destructive/10 text-destructive",
              )}
              aria-hidden
            >
              {rule.passed ? <Check className="size-3.5" /> : <X className="size-3.5" />}
            </span>
            <span className="min-w-0">
              <span className={cn("font-semibold", rule.passed && "text-muted-foreground")}>
                {rule.label}
              </span>
              {!rule.passed ? (
                <span className="block text-xs text-muted-foreground">{rule.hint}</span>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
      {!state && checking ? <p className="text-xs text-muted-foreground">Checking your password…</p> : null}
    </div>
  );
}
