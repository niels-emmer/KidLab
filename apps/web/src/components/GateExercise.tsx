import * as React from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Loader2,
  Sparkles,
  Swords,
} from "lucide-react";
import {
  api,
  type Challenge,
  type ChallengeCheckResponse,
} from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RuleWorld } from "@/components/RuleWorld";
import { ChoicePuzzleView } from "@/components/ChoicePuzzle";
import { TurtlePuzzle } from "@/components/TurtlePuzzle";
import { BuilderPuzzle } from "@/components/BuilderPuzzle";
import { SequencePuzzle } from "@/components/SequencePuzzle";
import { HtmlBoxPuzzle } from "@/components/HtmlBoxPuzzle";
import { cn } from "@/lib/utils";

/**
 * One gating exercise inside the lesson page (P1). Correctness stays server-side:
 * puzzle players call the existing `POST /api/challenges/:slug/check`, and a code
 * exercise opens the same challenge page it always had. Passing in either place
 * writes the same `progress(kind='challenge')` row, so the gate is one truth.
 */
export function GateExercise({
  slug,
  index,
  total,
  passed,
  onPassed,
}: {
  slug: string;
  index: number;
  total: number;
  passed: boolean;
  onPassed: () => void;
}) {
  const [challenge, setChallenge] = React.useState<Challenge | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [checkSignal, setCheckSignal] = React.useState(0);
  const [result, setResult] = React.useState<ChallengeCheckResponse | null>(null);
  const [checking, setChecking] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .getChallenge(slug)
      .then((next) => {
        if (!cancelled) setChallenge(next);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load this exercise.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const applyResult = React.useCallback(
    (response: ChallengeCheckResponse | null) => {
      setResult(response);
      if (response?.passed) onPassed();
    },
    [onPassed],
  );

  const isPuzzle = challenge ? challenge.kind !== "code" : false;
  const solved = passed || Boolean(result?.passed);

  function check() {
    if (!challenge) return;
    if (challenge.kind === "code") return; // code exercises pass on the challenge page
    setChecking(true);
    setCheckSignal((value) => value + 1);
    // The player owns the request; clear the spinner when its result lands.
    window.setTimeout(() => setChecking(false), 600);
  }

  return (
    <div
      className={cn(
        "rounded-3xl border-[3px] bg-card p-4 shadow-[0_6px_0_hsl(var(--secondary))] sm:p-5",
        solved ? "border-success/50" : "border-border",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-extrabold uppercase tracking-widest text-muted-foreground">
          Exercise {index} of {total}
        </p>
        {solved ? (
          <Badge variant="success">
            <CheckCircle2 className="size-4" />
            Passed
          </Badge>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs font-bold text-muted-foreground">
            <Circle className="size-3.5" />
            Not yet
          </span>
        )}
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-6 text-sm font-bold text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          Loading exercise…
        </div>
      ) : error ? (
        <p className="py-4 text-sm font-bold text-destructive">{error}</p>
      ) : challenge ? (
        <>
          <div className="mt-2 min-w-0">
            <h3 className="text-lg font-extrabold leading-tight">{challenge.title}</h3>
            <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{challenge.summary}</p>
          </div>

          {isPuzzle ? (
            <>
              <div
                key={challenge.slug}
                className="mt-3 min-h-[280px] rounded-2xl border-2 border-border bg-background p-2 sm:p-3"
              >
                {challenge.kind === "ruleworld" && challenge.puzzle?.kind === "ruleworld" ? (
                  <RuleWorld slug={challenge.slug} puzzle={challenge.puzzle} checkSignal={checkSignal} onResult={applyResult} />
                ) : null}
                {challenge.kind === "choice" && challenge.puzzle?.kind === "choice" ? (
                  <ChoicePuzzleView slug={challenge.slug} puzzle={challenge.puzzle} checkSignal={checkSignal} onResult={applyResult} />
                ) : null}
                {challenge.kind === "turtle" && challenge.puzzle?.kind === "turtle" ? (
                  <TurtlePuzzle slug={challenge.slug} puzzle={challenge.puzzle} checkSignal={checkSignal} onResult={applyResult} />
                ) : null}
                {challenge.kind === "builder" && challenge.puzzle?.kind === "builder" ? (
                  <BuilderPuzzle slug={challenge.slug} puzzle={challenge.puzzle} checkSignal={checkSignal} onResult={applyResult} />
                ) : null}
                {challenge.kind === "sequence" && challenge.puzzle?.kind === "sequence" ? (
                  <SequencePuzzle slug={challenge.slug} puzzle={challenge.puzzle} checkSignal={checkSignal} onResult={applyResult} />
                ) : null}
                {challenge.kind === "htmllab" && challenge.puzzle?.kind === "htmllab" ? (
                  <HtmlBoxPuzzle slug={challenge.slug} puzzle={challenge.puzzle} checkSignal={checkSignal} onResult={applyResult} />
                ) : null}
              </div>

              {result && !result.passed ? (
                <div className="mt-3 rounded-2xl border-2 border-warning-fill/50 bg-accent-sunshine-soft p-3">
                  <p className="text-sm font-extrabold text-warning">Not yet — that is the loop working.</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {result.results.find((item) => !item.passed)?.detail ?? "Change one thing and check again."}
                  </p>
                </div>
              ) : null}

              {solved ? null : (
                <Button className="mt-3 w-full" size="lg" onClick={() => void check()} disabled={checking}>
                  {checking ? <Loader2 className="size-5 animate-spin" /> : <Sparkles className="size-5" />}
                  Check my answer
                </Button>
              )}
            </>
          ) : (
            <div className="mt-3 rounded-2xl border-2 border-border bg-background p-3">
              <p className="text-sm text-muted-foreground">
                This exercise uses the code editor. Passing it there also opens this lesson — same gate, one truth.
              </p>
              <Button asChild className="mt-2 w-full" size="lg" variant={solved ? "outline" : "default"}>
                <Link to={`/challenges/${challenge.slug}`}>
                  <Swords className="size-5" />
                  {solved ? "Review this exercise" : "Open this exercise"}
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
