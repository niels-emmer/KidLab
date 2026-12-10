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
      <div className="rounded-xl border border-border bg-card p-4">
        <h2 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">Look carefully</h2>
        <p className="mt-2 text-base font-semibold text-foreground">{puzzle.prompt}</p>
        {puzzle.code ? (
          <pre className="mt-3 overflow-x-auto rounded-lg border border-border bg-muted p-3 text-xs leading-relaxed">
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
                "focus-ring flex items-start gap-3 rounded-xl border p-3 text-left text-sm transition-colors",
                selected
                  ? "border-primary bg-primary/10"
                  : "border-border bg-card hover:border-primary/40 hover:bg-muted",
              )}
            >
              <span
                className={cn(
                  "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border text-[11px] font-bold",
                  selected ? "border-primary bg-primary text-primary-foreground" : "border-border",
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
            "rounded-xl border p-4",
            result.passed ? "border-success/40 bg-success/10" : "border-destructive/40 bg-destructive/5",
          )}
        >
          <div className="flex items-center gap-2 text-sm font-bold">
            {result.passed ? (
              <>
                <CheckCircle2 className="size-4 text-success" />
                <span className="text-success">That is it.</span>
              </>
            ) : (
              <>
                <XCircle className="size-4 text-destructive" />
                <span className="text-destructive">Not this one.</span>
              </>
            )}
          </div>
          <div className="mt-2 flex items-start gap-2 text-sm text-foreground">
            <Lightbulb className="mt-0.5 size-4 shrink-0 text-warning" />
            <p>{result.explain ?? puzzle.explain}</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
