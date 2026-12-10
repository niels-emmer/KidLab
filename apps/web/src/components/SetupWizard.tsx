import * as React from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, KeyRound, Loader2, Plus, Sparkles, Trash2 } from "lucide-react";
import { api, ApiError, type SetupChild, type Tier } from "@/lib/api";
import { useProfile } from "@/contexts/ProfileProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Byte } from "@/components/Byte";
import { ReadAloud } from "@/components/ReadAloud";
import { cn, errorMessage } from "@/lib/utils";

const AVATARS = ["🦊", "🐼", "🦄", "🐙", "🦖", "🐱", "🚀", "🌟", "🐸", "🐝", "🦋", "🐢"];

interface ChildDraft {
  name: string;
  avatar: string;
  tier: Tier;
}

const EMPTY_CHILD: ChildDraft = { name: "", avatar: "🦊", tier: "explorer" };

function pinProblem(pin: string): string | null {
  if (pin.length < 4) return "Use at least 4 letters or numbers.";
  if (pin.length > 20) return "Use at most 20 letters or numbers.";
  if (!/^[A-Za-z0-9]+$/.test(pin)) return "Use only letters and numbers — no spaces or symbols.";
  return null;
}

function nameProblem(name: string): string | null {
  const trimmed = name.trim();
  if (!trimmed) return "Give this child a name.";
  if (trimmed.length > 24) return "Keep the name to 24 characters or fewer.";
  return null;
}

const STEPS = ["Parent PIN", "Add kids", "Ready"];

export function SetupWizard() {
  const navigate = useNavigate();
  const { refresh, selectProfile } = useProfile();

  const [step, setStep] = React.useState(0);
  const [pin, setPin] = React.useState("");
  const [confirmPin, setConfirmPin] = React.useState("");
  const [children, setChildren] = React.useState<ChildDraft[]>([{ ...EMPTY_CHILD }]);
  const [showErrors, setShowErrors] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const pinIssue = pinProblem(pin);
  const confirmIssue = !confirmPin
    ? "Type the same PIN again."
    : confirmPin !== pin
      ? "The two PINs don't match."
      : null;
  const childIssues = children.map((child) => nameProblem(child.name));

  function updateChild(index: number, patch: Partial<ChildDraft>) {
    setChildren((prev) => prev.map((child, i) => (i === index ? { ...child, ...patch } : child)));
  }

  function addChild() {
    setChildren((prev) => (prev.length >= 4 ? prev : [...prev, { ...EMPTY_CHILD }]));
  }

  function removeChild(index: number) {
    setChildren((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)));
  }

  function goNext() {
    if (step === 0) {
      if (pinIssue || confirmIssue) {
        setShowErrors(true);
        return;
      }
    }
    if (step === 1) {
      if (childIssues.some(Boolean)) {
        setShowErrors(true);
        return;
      }
    }
    setShowErrors(false);
    setStep((prev) => Math.min(prev + 1, STEPS.length - 1));
  }

  function goBack() {
    setShowErrors(false);
    setStep((prev) => Math.max(prev - 1, 0));
  }

  async function finish() {
    if (pinIssue || confirmIssue || childIssues.some(Boolean)) {
      setShowErrors(true);
      setStep(0);
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    const payload: SetupChild[] = children.map((child) => ({
      name: child.name.trim(),
      avatar: child.avatar,
      tier: child.tier,
    }));
    try {
      const result = await api.setup({ parentPin: pin, children: payload });
      await refresh();
      const first = result.profiles[0];
      if (first) selectProfile(first.id);
      navigate("/home", { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        // Another tab finished setup first. Reload so the config says so too.
        window.location.reload();
        return;
      }
      setSubmitError(errorMessage(err));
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
          <Sparkles className="size-4" />
          First-time setup
        </span>
      </header>

      <main className="container flex flex-1 flex-col py-6 sm:py-10">
        <div className="mx-auto w-full max-w-2xl">
          <ol className="mb-6 flex items-center justify-center gap-2" aria-label="Setup progress">
            {STEPS.map((label, index) => {
              const done = index < step;
              const active = index === step;
              return (
                <li key={label} className="flex items-center gap-2">
                  <span
                    className={cn(
                      "flex size-9 items-center justify-center rounded-full border-2 text-sm font-extrabold",
                      done && "border-success bg-success text-success-foreground",
                      active && "border-primary bg-primary text-primary-foreground",
                      !done && !active && "border-border bg-card text-muted-foreground",
                    )}
                    aria-current={active ? "step" : undefined}
                  >
                    {done ? <Check className="size-4" /> : index + 1}
                  </span>
                  <span
                    className={cn(
                      "text-sm font-bold",
                      active ? "text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {label}
                  </span>
                  {index < STEPS.length - 1 ? (
                    <span className="mx-1 hidden h-0.5 w-6 rounded-full bg-border sm:block" aria-hidden />
                  ) : null}
                </li>
              );
            })}
          </ol>

          <div className="rounded-[28px] border-[3px] border-border bg-card p-5 shadow-[0_6px_0_hsl(var(--secondary))] sm:p-8">
            {step === 0 ? (
              <section aria-labelledby="setup-pin-title" className="space-y-5">
                <div className="flex items-start gap-3">
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-accent-grape-soft text-primary">
                    <KeyRound className="size-6" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 id="setup-pin-title" className="text-2xl font-extrabold tracking-tight">
                        Make a grown-ups PIN
                      </h1>
                      <ReadAloud
                        compact
                        text="Make a grown-ups PIN. It keeps the settings safe. Use at least four letters or numbers."
                      />
                    </div>
                    <p className="mt-1 text-[15px] text-muted-foreground">
                      This PIN protects the Grown-ups area, where profiles and settings live. Only
                      grown-ups need it.
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="setup-pin">Parent PIN</Label>
                  <Input
                    id="setup-pin"
                    type="password"
                    inputMode="text"
                    autoComplete="new-password"
                    autoFocus
                    className="h-14 text-lg"
                    value={pin}
                    onChange={(event) => setPin(event.target.value)}
                    placeholder="4–20 letters or numbers"
                    aria-invalid={showErrors && Boolean(pinIssue)}
                    aria-describedby={showErrors && pinIssue ? "setup-pin-error" : undefined}
                  />
                  {showErrors && pinIssue ? (
                    <p id="setup-pin-error" role="alert" className="text-sm font-semibold text-destructive">
                      {pinIssue}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="setup-pin-confirm">Type it again</Label>
                  <Input
                    id="setup-pin-confirm"
                    type="password"
                    autoComplete="new-password"
                    className="h-14 text-lg"
                    value={confirmPin}
                    onChange={(event) => setConfirmPin(event.target.value)}
                    placeholder="Same PIN"
                    aria-invalid={showErrors && Boolean(confirmIssue)}
                    aria-describedby={showErrors && confirmIssue ? "setup-pin-confirm-error" : undefined}
                  />
                  {showErrors && confirmIssue ? (
                    <p
                      id="setup-pin-confirm-error"
                      role="alert"
                      className="text-sm font-semibold text-destructive"
                    >
                      {confirmIssue}
                    </p>
                  ) : null}
                </div>

                <p className="rounded-xl bg-muted p-3 text-sm text-muted-foreground">
                  Write it somewhere safe. If you forget it, you can reset it from the server — see
                  the KidLab README.
                </p>
              </section>
            ) : null}

            {step === 1 ? (
              <section aria-labelledby="setup-kids-title" className="space-y-5">
                <div className="flex items-start gap-3">
                  <span className="text-3xl" aria-hidden>
                    🧑‍🚀
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 id="setup-kids-title" className="text-2xl font-extrabold tracking-tight">
                        Add your kids
                      </h1>
                      <ReadAloud
                        compact
                        text="Add your kids. Choose a picture and how they like to play. You can add up to four."
                      />
                    </div>
                    <p className="mt-1 text-[15px] text-muted-foreground">
                      Each child gets their own projects and hints. Add between one and four.
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  {children.map((child, index) => (
                    <fieldset
                      key={index}
                      className="space-y-4 rounded-2xl border-2 border-border p-4 sm:p-5"
                    >
                      <legend className="px-2 text-sm font-extrabold uppercase tracking-[0.1em] text-muted-foreground">
                        Child {index + 1}
                      </legend>

                      <div className="flex items-start gap-3">
                        <div className="flex-1 space-y-2">
                          <Label htmlFor={`child-name-${index}`}>Name</Label>
                          <Input
                            id={`child-name-${index}`}
                            className="h-14 text-lg"
                            value={child.name}
                            onChange={(event) => updateChild(index, { name: event.target.value })}
                            placeholder="e.g. Robin"
                            aria-invalid={showErrors && Boolean(childIssues[index])}
                            aria-describedby={
                              showErrors && childIssues[index] ? `child-name-error-${index}` : undefined
                            }
                          />
                          {showErrors && childIssues[index] ? (
                            <p
                              id={`child-name-error-${index}`}
                              role="alert"
                              className="text-sm font-semibold text-destructive"
                            >
                              {childIssues[index]}
                            </p>
                          ) : null}
                        </div>
                        {children.length > 1 ? (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="mt-7 shrink-0 text-muted-foreground hover:text-destructive"
                            aria-label={`Remove child ${index + 1}`}
                            onClick={() => removeChild(index)}
                          >
                            <Trash2 className="size-5" />
                          </Button>
                        ) : null}
                      </div>

                      <div className="space-y-2">
                        <Label>Pick a picture</Label>
                        <div className="flex flex-wrap gap-2">
                          {AVATARS.map((emoji) => (
                            <button
                              key={emoji}
                              type="button"
                              onClick={() => updateChild(index, { avatar: emoji })}
                              aria-pressed={child.avatar === emoji}
                              aria-label={`Choose ${emoji}`}
                              className={cn(
                                "focus-ring flex size-14 items-center justify-center rounded-xl border-2 text-2xl transition-colors",
                                child.avatar === emoji
                                  ? "border-primary bg-primary/10"
                                  : "border-border hover:border-primary/50",
                              )}
                            >
                              {emoji}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label>How do they like to play?</Label>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <TierChoice
                            tier="explorer"
                            selected={child.tier}
                            onSelect={(tier) => updateChild(index, { tier })}
                          />
                          <TierChoice
                            tier="builder"
                            selected={child.tier}
                            onSelect={(tier) => updateChild(index, { tier })}
                          />
                        </div>
                      </div>
                    </fieldset>
                  ))}
                </div>

                {children.length < 4 ? (
                  <Button variant="outline" className="w-full" onClick={addChild}>
                    <Plus className="size-5" />
                    Add another child
                  </Button>
                ) : null}
              </section>
            ) : null}

            {step === 2 ? (
              <section aria-labelledby="setup-ready-title" className="space-y-5">
                <div className="flex flex-col items-center gap-2 text-center">
                  <Byte state="cheer" className="size-24" />
                  <h1 id="setup-ready-title" className="text-2xl font-extrabold tracking-tight">
                    Ready to play!
                  </h1>
                  <ReadAloud compact text="Ready to play. Check the kids below, then start playing." />
                  <p className="max-w-md text-[15px] text-muted-foreground">
                    Here is who is joining KidLab. You can add more later in the Grown-ups area.
                  </p>
                </div>

                <ul className="space-y-3">
                  {children.map((child, index) => (
                    <li
                      key={index}
                      className="flex items-center gap-3 rounded-2xl border-2 border-border bg-background p-3"
                    >
                      <span className="flex size-14 items-center justify-center rounded-full bg-secondary text-3xl" aria-hidden>
                        {child.avatar}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-lg font-extrabold">{child.name.trim()}</p>
                        <Badge variant={child.tier === "explorer" ? "mint" : "grape"}>
                          {child.tier === "explorer" ? "🌱 Explorer" : "🔧 Builder"}
                        </Badge>
                      </div>
                    </li>
                  ))}
                </ul>

                <div className="flex items-center gap-2 rounded-xl bg-muted p-3 text-sm text-muted-foreground">
                  <KeyRound className="size-4 shrink-0" />
                  <span>Parent PIN is set. Keep it somewhere safe for the Grown-ups area.</span>
                </div>
              </section>
            ) : null}

            {submitError ? (
              <p role="alert" className="mt-4 rounded-xl bg-destructive/10 p-3 text-sm font-semibold text-destructive">
                {submitError}
              </p>
            ) : null}
          </div>

          <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            {step > 0 ? (
              <Button variant="outline" onClick={goBack} disabled={submitting} className="w-full sm:w-auto">
                <ArrowLeft className="size-5" />
                Back
              </Button>
            ) : (
              <span className="hidden sm:block" />
            )}

            {step < STEPS.length - 1 ? (
              <Button onClick={goNext} className="w-full sm:w-auto">
                Next
                <ArrowRight className="size-5" />
              </Button>
            ) : (
              <Button size="kid" onClick={() => void finish()} disabled={submitting} className="w-full sm:w-auto">
                {submitting ? <Loader2 className="size-5 animate-spin" /> : <Sparkles className="size-5" />}
                Start playing
              </Button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

function TierChoice({
  tier,
  selected,
  onSelect,
}: {
  tier: Tier;
  selected: Tier;
  onSelect: (tier: Tier) => void;
}) {
  const explorer = tier === "explorer";
  const active = selected === tier;
  return (
    <button
      type="button"
      onClick={() => onSelect(tier)}
      aria-pressed={active}
      className={cn(
        "focus-ring flex min-h-16 w-full items-center gap-3 rounded-2xl border-2 p-3 text-left transition-colors",
        active
          ? explorer
            ? "border-accent-mint bg-accent-mint-soft"
            : "border-accent-grape bg-accent-grape-soft"
          : "border-border hover:border-primary/40",
      )}
    >
      <span className="text-2xl" aria-hidden>
        {explorer ? "🌱" : "🔧"}
      </span>
      <span className="min-w-0">
        <span className="flex items-center gap-1.5 text-base font-extrabold">
          {explorer ? "Explorer" : "Builder"}
          {active ? <Check className="size-4 text-success" /> : null}
        </span>
        <span className="block text-sm leading-snug text-muted-foreground">
          {explorer ? "Taps and picks. Ages ~6–8." : "Types real code. Ages ~9–11."}
        </span>
      </span>
    </button>
  );
}
