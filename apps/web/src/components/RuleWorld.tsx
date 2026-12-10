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
  if (text === "outside" || text === "open" || text === "shining" || text === "yes" || text === "earned" || text === "jumping") {
    return "border-success/40 bg-success/10 text-success";
  }
  if (text === "inside" || text === "shut" || text === "no" || text === "none" || text === "cloudy") {
    return "border-border bg-muted text-muted-foreground";
  }
  return "border-border bg-muted text-foreground";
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
    if (!traces) return;
    if (frame >= maxFrame) return;
    const timer = window.setTimeout(() => setFrame((f) => f + 1), 650);
    return () => window.clearTimeout(timer);
  }, [traces, frame, maxFrame]);

  React.useEffect(() => {
    if (!traces) {
      setFired([]);
      return;
    }
    setFired(traces[0]?.ticks[Math.min(frame, maxFrame)]?.fired ?? []);
  }, [traces, frame, maxFrame]);

  function toggle(ruleId: string) {
    setOrder((current) =>
      current.includes(ruleId) ? current.filter((id) => id !== ruleId) : [...current, ruleId],
    );
    setTraces(null);
    setFrame(0);
    onResult(null);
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
    setTraces(null);
    setFrame(0);
    onResult(null);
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

  // Parent asks for a check by bumping checkSignal.
  React.useEffect(() => {
    if (checkSignal === 0) return;
    let cancelled = false;
    setChecking(true);
    setError(null);
    api
      .checkChallenge(slug, { html: "", css: "", js: "" }, { ruleIds: order, ticks: puzzle.ticks })
      .then((response) => {
        if (cancelled) return;
        onResult(response);
        // Show the final state of the submitted program, even if the learner
        // never pressed Try it.
        return api.simulateChallenge(slug, order, puzzle.ticks).then((sim) => {
          if (cancelled) return;
          setTraces(sim.traces);
          setFrame(Math.max(0, (sim.traces[0]?.ticks.length ?? 1) - 1));
        });
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not check this puzzle.");
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkSignal]);

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto p-1">
      <div className="rounded-xl border border-border bg-card p-4">
        <p className="text-sm text-foreground">{puzzle.intro}</p>
        <p className="mt-2 text-sm font-semibold text-primary">🎯 {puzzle.goal}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {puzzle.ticks} turn{puzzle.ticks === 1 ? "" : "s"} · conditions are checked at the start of every turn
        </p>
      </div>

      <section aria-label="The world">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">The world</h2>
          <span className="text-xs text-muted-foreground">
            turn {Math.min(frame, maxFrame)} of {maxFrame}
          </span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {puzzle.worlds.map((world) => {
            const trace = traces?.find((t) => t.worldId === world.id);
            const state = trace ? stateOf(trace, frame) : world.state;
            const goalMet = trace?.goalMet;
            return (
              <div
                key={world.id}
                className={cn(
                  "rounded-xl border p-3 transition-colors",
                  goalMet === true
                    ? "border-success/50 bg-success/5"
                    : goalMet === false
                      ? "border-destructive/40 bg-destructive/5"
                      : "border-border bg-card",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="truncate text-sm font-bold">{world.label}</h3>
                  {goalMet === true ? (
                    <Badge variant="success">
                      <CheckCircle2 className="size-3" /> goal
                    </Badge>
                  ) : goalMet === false ? (
                    <Badge variant="destructive">
                      <XCircle className="size-3" /> not yet
                    </Badge>
                  ) : null}
                </div>
                <ul className="mt-2 space-y-2">
                  {puzzle.things.map((thing) => {
                    const props = state[thing.id] ?? {};
                    return (
                      <li key={thing.id} className="flex items-start gap-2">
                        <span className="text-xl leading-none" aria-hidden>
                          {thing.emoji}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-muted-foreground">{thing.label}</p>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {Object.keys(props).length === 0 ? (
                              <span className="text-xs text-muted-foreground">—</span>
                            ) : (
                              Object.keys(props).map((prop) => (
                                <span
                                  key={prop}
                                  className={cn(
                                    "rounded-md border px-1.5 py-0.5 text-xs font-medium",
                                    valueTone(props[prop]),
                                  )}
                                >
                                  {humanize(prop)}: {String(props[prop])}
                                </span>
                              ))
                            )}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      <section aria-label="Your rules">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">
            Your rules <span className="font-normal normal-case">(in order)</span>
          </h2>
          {order.length > 0 ? (
            <Button variant="ghost" size="sm" onClick={() => { setOrder([]); setTraces(null); onResult(null); }}>
              <RotateCcw className="size-3.5" /> Clear
            </Button>
          ) : null}
        </div>

        {order.length > 0 ? (
          <ol className="mb-3 space-y-1">
            {order.map((id, index) => {
              const rule = palette.find((r) => r.id === id);
              const didFire = fired.includes(id);
              return (
                <li
                  key={id}
                  className={cn(
                    "flex items-center gap-2 rounded-lg border px-2 py-1.5 text-sm",
                    didFire ? "border-primary/50 bg-primary/10" : "border-border bg-muted",
                  )}
                >
                  <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1">{rule?.text ?? id}</span>
                  {didFire ? (
                    <span className="shrink-0 text-[10px] font-bold uppercase text-primary">fired</span>
                  ) : null}
                  <span className="flex shrink-0 gap-0.5">
                    <button
                      type="button"
                      aria-label="Move up"
                      className="focus-ring rounded p-1 hover:bg-background"
                      onClick={() => move(id, -1)}
                      disabled={index === 0}
                    >
                      <ArrowUp className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Move down"
                      className="focus-ring rounded p-1 hover:bg-background"
                      onClick={() => move(id, 1)}
                      disabled={index === order.length - 1}
                    >
                      <ArrowDown className="size-3.5" />
                    </button>
                  </span>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="mb-3 rounded-lg border border-dashed border-border p-3 text-sm text-muted-foreground">
            Tap a rule below to add it. The order matters.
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
                  "focus-ring rounded-xl border p-3 text-left text-sm transition-colors",
                  selected
                    ? "border-primary bg-primary/10 text-foreground"
                    : "border-border bg-card hover:border-primary/40 hover:bg-muted",
                )}
              >
                <span className="font-semibold">{rule.text}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Stick the controls to the bottom so "Try it" is always reachable. */}
      <div className="sticky bottom-0 -mx-1 mt-auto flex flex-wrap items-center gap-2 border-t border-border bg-background/95 px-1 py-2 backdrop-blur">
        <Button onClick={() => void tryIt()} disabled={busy || checking || order.length === 0}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
          Try it
        </Button>
        {traces ? (
          <Button
            variant="outline"
            onClick={() => {
              setFrame(0);
            }}
          >
            Replay
          </Button>
        ) : null}
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
      </div>
    </div>
  );
}
