import * as React from "react";
import { ArrowDown, ArrowUp, CheckCircle2, Loader2, Play, RotateCcw, XCircle } from "lucide-react";
import {
  api,
  type ChallengeCheckResponse,
  type PuzzleState,
  type PuzzleTrace,
  type PuzzleValue,
  type RuleWorldPuzzle,
} from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** hasEaten -> "has eaten", place -> "place" */
function humanize(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/_/g, " ")
    .toLowerCase();
}

function valueTone(value: PuzzleValue): string {
  const text = String(value).toLowerCase();
  if (["outside", "open", "shining", "yes", "earned", "jumping"].includes(text)) {
    return "text-success";
  }
  if (["inside", "shut", "no", "none", "cloudy"].includes(text)) {
    return "text-muted-foreground";
  }
  return "text-foreground";
}

function stateOf(trace: PuzzleTrace | undefined, frame: number): PuzzleState {
  if (!trace) return {};
  const tick = trace.ticks[Math.min(frame, trace.ticks.length - 1)];
  return tick?.state ?? {};
}

interface RuleWorldProps {
  slug: string;
  puzzle: RuleWorldPuzzle;
  checkSignal: number;
  onResult: (result: ChallengeCheckResponse | null) => void;
}

export function RuleWorld({ slug, puzzle, checkSignal, onResult }: RuleWorldProps) {
  const [order, setOrder] = React.useState<string[]>([]);
  const [traces, setTraces] = React.useState<PuzzleTrace[] | null>(null);
  const [frame, setFrame] = React.useState(0);
  const [busy, setBusy] = React.useState(false);
  const [checking, setChecking] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [fired, setFired] = React.useState<string[]>([]);

  const palette = puzzle.palette;
  const maxFrame = Math.max(0, (traces?.[0]?.ticks.length ?? 1) - 1);

  // Animate through the trace so "Try it" feels like a machine ticking.
  React.useEffect(() => {
    if (!traces || frame >= maxFrame) return;
    const timer = window.setTimeout(() => setFrame((value) => value + 1), 650);
    return () => window.clearTimeout(timer);
  }, [traces, frame, maxFrame]);

  React.useEffect(() => {
    if (!traces) {
      setFired([]);
      return;
    }
    setFired(traces[0]?.ticks[Math.min(frame, maxFrame)]?.fired ?? []);
  }, [traces, frame, maxFrame]);

  function resetRun() {
    setTraces(null);
    setFrame(0);
    onResult(null);
    setError(null);
  }

  function toggle(ruleId: string) {
    setOrder((current) =>
      current.includes(ruleId) ? current.filter((id) => id !== ruleId) : [...current, ruleId],
    );
    resetRun();
  }

  function move(ruleId: string, direction: -1 | 1) {
    setOrder((current) => {
      const index = current.indexOf(ruleId);
      const next = index + direction;
      if (index < 0 || next < 0 || next >= current.length) return current;
      const copy = [...current];
      copy[index] = copy[next];
      copy[next] = ruleId;
      return copy;
    });
    resetRun();
  }

  async function tryIt() {
    if (order.length === 0) {
      setError("Pick at least one rule first.");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const response = await api.simulateChallenge(slug, order, puzzle.ticks);
      setTraces(response.traces);
      setFrame(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not run the world.");
    } finally {
      setBusy(false);
    }
  }

  // The parent asks for a check by bumping checkSignal.
  React.useEffect(() => {
    if (checkSignal === 0) return;
    if (order.length === 0) {
      setError("Pick at least one rule first.");
      return;
    }
    let cancelled = false;
    setChecking(true);
    setError(null);
    api
      .checkChallenge(slug, { html: "", css: "", js: "" }, { ruleIds: order, ticks: puzzle.ticks })
      .then((response) => {
        if (cancelled) return;
        onResult(response);
        return api.simulateChallenge(slug, order, puzzle.ticks).then((simulation) => {
          if (cancelled) return;
          setTraces(simulation.traces);
          setFrame(Math.max(0, (simulation.traces[0]?.ticks.length ?? 1) - 1));
        });
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not check this puzzle.");
        }
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });
    return () => {
      cancelled = true;
    };
    // The check only runs when the parent bumps the signal.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkSignal]);

  return (
    <div className="flex min-h-0 flex-col gap-3 lg:h-full">
      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto pr-1 max-lg:overflow-visible">
        <div className="rounded-2xl border-2 border-border bg-card p-4">
          <p className="hidden text-[15px] text-muted-foreground sm:block">{puzzle.intro}</p>
          <p className="mt-1 text-[17px] font-extrabold text-primary">🎯 {puzzle.goal}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {puzzle.ticks} turn{puzzle.ticks === 1 ? "" : "s"} · rules check at the start of each turn
          </p>
        </div>

        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          <div className="space-y-3">
        <section aria-label="The world">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="text-xs font-extrabold uppercase tracking-widest text-muted-foreground">
              The world
            </h2>
            <span className="text-[13px] text-muted-foreground">
              turn {Math.min(frame, maxFrame)} of {maxFrame}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {puzzle.worlds.map((world) => {
              const trace = traces?.find((item) => item.worldId === world.id);
              const state = trace ? stateOf(trace, frame) : world.state;
              const goalMet = trace?.goalMet;
              return (
                <div
                  key={world.id}
                  className={cn(
                    "rounded-2xl border-2 p-3 transition-colors",
                    goalMet === true
                      ? "border-success/50 bg-success-soft"
                      : goalMet === false
                        ? "border-warning-fill/50 bg-accent-sunshine-soft"
                        : "border-border bg-card",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[15px] font-extrabold leading-tight">{world.label}</h3>
                    {goalMet === true ? (
                      <Badge variant="success" className="shrink-0 px-2 py-0 text-xs">
                        <CheckCircle2 className="size-4" />
                        goal
                      </Badge>
                    ) : goalMet === false ? (
                      <Badge variant="warning" className="shrink-0 px-2 py-0 text-xs">
                        <XCircle className="size-4" />
                        not yet
                      </Badge>
                    ) : null}
                  </div>
                  <ul className="mt-2 space-y-1">
                    {puzzle.things.map((thing) => {
                      const props = state[thing.id] ?? {};
                      const propNames = Object.keys(props);
                      const values = propNames.map((prop) => String(props[prop])).join(" · ");
                      const readableProps = propNames
                        .map((prop) => `${humanize(prop)} ${String(props[prop])}`)
                        .join(", ");
                      return (
                        <li
                          key={thing.id}
                          aria-label={`${thing.label}: ${readableProps || "nothing yet"}`}
                          className="flex items-center gap-2 rounded-lg bg-muted/60 px-2 py-1.5"
                        >
                          <span className="text-2xl leading-none" aria-hidden>
                            {thing.emoji}
                          </span>
                          <span className="min-w-0 flex-1 text-[13px] font-bold text-muted-foreground">
                            {thing.label}
                          </span>
                          <span
                            className={cn(
                              "text-right text-[13px] font-bold",
                              values ? valueTone(props[propNames[0]]) : "text-muted-foreground",
                            )}
                          >
                            {values || "—"}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>
          </div>

          <div className="space-y-3">
        <section aria-label="Your rules">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="text-xs font-extrabold uppercase tracking-widest text-muted-foreground">
              Your rules <span className="font-normal normal-case">(in order)</span>
            </h2>
            {order.length > 0 ? (
              <Button
                variant="ghost"
                className="min-h-12"
                onClick={() => {
                  setOrder([]);
                  resetRun();
                }}
              >
                <RotateCcw className="size-4" />
                Clear
              </Button>
            ) : null}
          </div>

          {order.length > 0 ? (
            <ol className="mb-3 space-y-2">
              {order.map((id, index) => {
                const rule = palette.find((item) => item.id === id);
                const didFire = fired.includes(id);
                return (
                  <li
                    key={id}
                    className={cn(
                      "flex items-center gap-2 rounded-2xl border-2 p-2 text-[16px]",
                      didFire ? "border-accent-coral/60 bg-accent-coral-soft" : "border-border bg-muted",
                    )}
                  >
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-coral text-sm font-extrabold text-[#1B1206]">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 leading-snug">{rule?.text ?? id}</span>
                    {didFire ? (
                      <span className="shrink-0 text-[10px] font-extrabold uppercase text-[hsl(var(--primary-strong))]">
                        fired
                      </span>
                    ) : null}
                    <span className="flex shrink-0 gap-1">
                      <button
                        type="button"
                        aria-label="Move rule up"
                        className="focus-ring flex size-12 items-center justify-center rounded-xl bg-card hover:bg-secondary disabled:opacity-30"
                        onClick={() => move(id, -1)}
                        disabled={index === 0}
                      >
                        <ArrowUp className="size-5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Move rule down"
                        className="focus-ring flex size-12 items-center justify-center rounded-xl bg-card hover:bg-secondary disabled:opacity-30"
                        onClick={() => move(id, 1)}
                        disabled={index === order.length - 1}
                      >
                        <ArrowDown className="size-5" />
                      </button>
                    </span>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="mb-3 rounded-2xl border-2 border-dashed border-border p-3 text-[15px] leading-snug text-muted-foreground">
              Tap a rule to add it. Order matters.
            </p>
          )}

          <div className="grid gap-2">
            {palette.map((rule) => {
              const selected = order.includes(rule.id);
              return (
                <button
                  key={rule.id}
                  type="button"
                  onClick={() => toggle(rule.id)}
                  aria-pressed={selected}
                  className={cn(
                    "focus-ring min-h-14 rounded-2xl border-2 p-3 text-left text-[15px] font-semibold transition-colors",
                    selected
                      ? "border-accent-coral bg-accent-coral-soft text-foreground"
                      : "border-border bg-card hover:border-accent-coral/40 hover:bg-secondary",
                  )}
                >
                  {rule.text}
                </button>
              );
            })}
          </div>
        </section>
          </div>
        </div>
      </div>

      <div className="shrink-0 border-t border-border pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => void tryIt()} disabled={busy || checking || order.length === 0}>
            {busy ? <Loader2 className="size-5 animate-spin" /> : <Play className="size-5" />}
            Try it
          </Button>
          {traces ? (
            <Button variant="outline" onClick={() => setFrame(0)}>
              Replay
            </Button>
          ) : null}
          {error ? <p className="text-sm font-semibold text-destructive">{error}</p> : null}
        </div>
      </div>
    </div>
  );
}
