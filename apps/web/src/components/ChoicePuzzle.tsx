import * as React from "react";
import { CheckCircle2, Loader2, Lightbulb, XCircle } from "lucide-react";
import { api, type ChallengeCheckResponse, type ChoicePuzzle } from "@/lib/api";
import { cn } from "@/lib/utils";

interface ChoicePuzzleProps {
  slug: string;
  puzzle: ChoicePuzzle;
  checkSignal: number;
  onResult: (result: ChallengeCheckResponse | null) => void;
}

/**
 * Multiple choice, optionally around a code snippet. The teaching note
 * ("explain") is shown only after the learner has committed to an answer.
 */
export function ChoicePuzzleView({ slug, puzzle, checkSignal, onResult }: ChoicePuzzleProps) {
  const [choiceId, setChoiceId] = React.useState<string>("");
  const [result, setResult] = React.useState<ChallengeCheckResponse | null>(null);
  const [checking, setChecking] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  function pick(id: string) {
    setChoiceId(id);
    setResult(null);
    onResult(null);
  }

  React.useEffect(() => {
    if (checkSignal === 0) return;
    if (!choiceId) {
      setError("Pick an answer first.");
      return;
    }
    let cancelled = false;
    setChecking(true);
    setError(null);
    api
      .checkChallenge(slug, { html: "", css: "", js: "" }, { choiceId })
      .then((response) => {
        if (cancelled) return;
        setResult(response);
        onResult(response);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not check this answer.");
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkSignal]);

  const answered = result !== null;

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto p-1">
      <div className="rounded-3xl border-[3px] border-border bg-card p-5">
        <h2 className="text-xs font-extrabold uppercase tracking-widest text-muted-foreground">Look carefully</h2>
        <p className="mt-2 text-[18px] font-bold text-foreground">{puzzle.prompt}</p>
        {puzzle.code ? (
          <pre className="mt-3 overflow-x-auto rounded-2xl border border-border bg-muted p-4 font-mono text-[15px] leading-relaxed">
            <code>{puzzle.code}</code>
          </pre>
        ) : null}
      </div>

      <div className="grid gap-2" role="radiogroup" aria-label="Answer options">
        {puzzle.options.map((option) => {
          const selected = choiceId === option.id;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => pick(option.id)}
              className={cn(
                "focus-ring flex min-h-16 items-start gap-3 rounded-2xl border-2 p-4 text-left text-[17px] transition-colors",
                selected
                  ? "border-accent-coral bg-accent-coral-soft"
                  : "border-border bg-card hover:border-accent-coral/40 hover:bg-secondary",
              )}
            >
              <span
                className={cn(
                  "mt-0.5 grid size-8 shrink-0 place-items-center rounded-full border-2 text-sm font-extrabold",
                  selected ? "border-accent-coral bg-accent-coral text-[#1B1206]" : "border-border",
                )}
              >
                {option.id}
              </span>
              <span className="min-w-0">{option.text}</span>
            </button>
          );
        })}
      </div>

      {checking ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Checking…
        </p>
      ) : null}

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      {answered ? (
        <div
          className={cn(
            "rounded-3xl border-2 p-5",
            result.passed ? "border-success/40 bg-success-soft" : "border-warning-fill/50 bg-accent-sunshine-soft",
          )}
        >
          <div className="flex items-center gap-2 text-[17px] font-extrabold">
            {result.passed ? (
              <>
                <CheckCircle2 className="size-4 text-success" />
                <span className="text-success">That is it.</span>
              </>
            ) : (
              <>
                <XCircle className="size-5 text-warning" />
                <span className="text-warning">Not this one.</span>
              </>
            )}
          </div>
          <div className="mt-2 flex items-start gap-2 text-[16px] text-foreground">
            <Lightbulb className="mt-0.5 size-5 shrink-0 text-warning" />
            <p>{result.explain ?? puzzle.explain}</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
