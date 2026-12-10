import * as React from "react";
import { ArrowUp, Loader2, Play, RotateCcw, Trash2 } from "lucide-react";
import {
  api,
  type ChallengeCheckResponse,
  type ProjectFiles,
  type TurtleCommand,
  type TurtleFrame,
  type TurtleHeading,
  type TurtlePuzzle,
} from "@/lib/api";
import { Button } from "@/components/ui/button";
import { ReadAloud } from "@/components/ReadAloud";
import { cn } from "@/lib/utils";

const EMPTY_FILES: ProjectFiles = { html: "", css: "", js: "" };

const HEADING_DEG: Record<TurtleHeading, number> = { N: 0, E: 90, S: 180, W: 270 };

interface TurtlePuzzleProps {
  slug: string;
  puzzle: TurtlePuzzle;
  checkSignal: number;
  onResult: (result: ChallengeCheckResponse | null) => void;
}

function cellKey(x: number, y: number): string {
  return `${x},${y}`;
}

function commandLabel(command: TurtleCommand): string {
  if (command.op === "forward") return `Forward ${command.steps}`;
  if (command.op === "turn") return command.dir === "left" ? "Turn left" : "Turn right";
  return `Repeat ${command.times} ×`;
}

/** Plain pseudo-code of the block program, shown behind a toggle. */
function pseudoLine(command: TurtleCommand): string {
  if (command.op === "forward") return `forward ${command.steps}`;
  if (command.op === "turn") return `turn ${command.dir}`;
  const body = command.body.map(pseudoLine).join("; ");
  return `repeat ${command.times} { ${body} }`;
}

/**
 * Logo-style turtle. Big tap/drag command blocks, no typing. The server is the
 * only simulator; this component just animates the returned trace.
 */
export function TurtlePuzzle({ slug, puzzle, checkSignal, onResult }: TurtlePuzzleProps) {
  const [program, setProgram] = React.useState<TurtleCommand[]>([]);
  const [trace, setTrace] = React.useState<TurtleFrame[] | null>(null);
  const [frame, setFrame] = React.useState(0);
  const [violation, setViolation] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [checking, setChecking] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const wallSet = React.useMemo(
    () => new Set((puzzle.walls ?? []).map((c) => cellKey(c.x, c.y))),
    [puzzle.walls],
  );
  const goalReach = puzzle.goal.type === "reach" ? puzzle.goal : null;
  const trailSet = React.useMemo(
    () => new Set(puzzle.goal.type === "trail" ? puzzle.goal.cells.map((c) => cellKey(c.x, c.y)) : []),
    [puzzle.goal],
  );

  const maxFrame = Math.max(0, (trace?.length ?? 1) - 1);
  const turtle: TurtleFrame = trace
    ? trace[Math.min(frame, trace.length - 1)]
    : { x: puzzle.start.x, y: puzzle.start.y, heading: puzzle.start.heading };

  React.useEffect(() => {
    if (!trace || frame >= maxFrame) return;
    const timer = window.setTimeout(() => setFrame((value) => value + 1), 480);
    return () => window.clearTimeout(timer);
  }, [trace, frame, maxFrame]);

  function reset() {
    setTrace(null);
    setFrame(0);
    setViolation(null);
    setError(null);
    onResult(null);
  }

  function addRoot(command: TurtleCommand) {
    setProgram((current) => [...current, command]);
    reset();
  }

  function addToBody(index: number, command: TurtleCommand) {
    setProgram((current) =>
      current.map((item, i) =>
        i === index && item.op === "repeat" ? { ...item, body: [...item.body, command] } : item,
      ),
    );
    reset();
  }

  function removeRoot(index: number) {
    setProgram((current) => current.filter((_, i) => i !== index));
    reset();
  }

  function removeFromBody(index: number, bodyIndex: number) {
    setProgram((current) =>
      current.map((item, i) =>
        i === index && item.op === "repeat"
          ? { ...item, body: item.body.filter((_, k) => k !== bodyIndex) }
          : item,
      ),
    );
    reset();
  }

  function changeTimes(index: number, delta: number) {
    setProgram((current) =>
      current.map((item, i) =>
        i === index && item.op === "repeat"
          ? { ...item, times: Math.max(1, Math.min(10, item.times + delta)) }
          : item,
      ),
    );
    reset();
  }

  async function run() {
    if (program.length === 0) {
      setError("Add at least one block first.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const response = await api.simulatePuzzle(slug, { commands: program });
      if (response.kind !== "turtle") return;
      setTrace(response.trace);
      setFrame(0);
      setViolation(
        response.violation
          ? response.violation.type === "wall"
            ? "Bump! The turtle hit a wall."
            : response.violation.type === "oob"
              ? "Oops! The turtle walked off the grid."
              : "That program took too many steps."
          : null,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not run the turtle.");
    } finally {
      setBusy(false);
    }
  }

  React.useEffect(() => {
    if (checkSignal === 0) return;
    if (program.length === 0) {
      setError("Add at least one block first.");
      return;
    }
    let cancelled = false;
    setChecking(true);
    setError(null);
    api
      .checkChallenge(slug, EMPTY_FILES, { commands: program })
      .then((response) => {
        if (cancelled) return;
        onResult(response);
        return api.simulatePuzzle(slug, { commands: program }).then((simulation) => {
          if (cancelled || simulation.kind !== "turtle") return;
          setTrace(simulation.trace);
          setFrame(Math.max(0, simulation.trace.length - 1));
          setViolation(
            simulation.violation
              ? simulation.violation.type === "wall"
                ? "Bump! The turtle hit a wall."
                : simulation.violation.type === "oob"
                  ? "Oops! The turtle walked off the grid."
                  : "That program took too many steps."
              : null,
          );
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
    // The check only runs when the parent bumps the signal.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkSignal]);

  function dragStart(event: React.DragEvent, command: TurtleCommand) {
    event.dataTransfer.setData("text/plain", JSON.stringify(command));
    event.dataTransfer.effectAllowed = "copy";
  }

  function dropInto(event: React.DragEvent, target: "root" | number) {
    event.preventDefault();
    try {
      const parsed = JSON.parse(event.dataTransfer.getData("text/plain")) as TurtleCommand;
      if (!parsed || typeof parsed.op !== "string") return;
      if (target === "root") addRoot(parsed);
      else if (parsed.op !== "repeat") addToBody(target, parsed);
    } catch {
      /* ignore malformed drags */
    }
  }

  const goalText =
    puzzle.goal.type === "reach"
      ? `Reach the star at column ${puzzle.goal.x + 1}, row ${puzzle.goal.y + 1}.`
      : "Walk the turtle over every dotted square.";

  const cells: Array<{ x: number; y: number }> = [];
  for (let y = 0; y < puzzle.grid.h; y += 1) {
    for (let x = 0; x < puzzle.grid.w; x += 1) cells.push({ x, y });
  }

  return (
    <div className="flex min-h-0 flex-col gap-3 lg:h-full">
      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto pr-1 max-lg:overflow-visible">
        <div className="rounded-2xl border-2 border-border bg-card p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[15px] text-muted-foreground">{puzzle.intro}</p>
              <p className="mt-1 text-[17px] font-extrabold text-primary">🎯 {goalText}</p>
            </div>
            <ReadAloud compact text={goalText} label="Read the goal" />
          </div>
        </div>

        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          <section aria-label="The grid">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-xs font-extrabold uppercase tracking-widest text-muted-foreground">The grid</h2>
              {trace ? (
                <span className="text-[13px] text-muted-foreground">
                  step {Math.min(frame, maxFrame)} of {maxFrame}
                </span>
              ) : null}
            </div>
            <div
              className="mx-auto w-full max-w-[440px] rounded-2xl border-2 border-border bg-secondary/40 p-2"
              style={{ display: "grid", gridTemplateColumns: `repeat(${puzzle.grid.w}, minmax(0, 1fr))`, gap: 4 }}
            >
              {cells.map(({ x, y }) => {
                const key = cellKey(x, y);
                const isWall = wallSet.has(key);
                const isTrail = trailSet.has(key);
                const isStar = goalReach && goalReach.x === x && goalReach.y === y;
                const hasTurtle = turtle.x === x && turtle.y === y;
                return (
                  <div
                    key={key}
                    className={cn(
                      "relative flex aspect-square items-center justify-center rounded-lg border text-lg",
                      isWall
                        ? "border-border bg-[hsl(var(--secondary))]"
                        : isTrail
                          ? "border-dashed border-accent-sky/60 bg-accent-sky-soft"
                          : "border-border/60 bg-card",
                    )}
                  >
                    {isWall ? <span aria-hidden>🧱</span> : null}
                    {isStar && !hasTurtle ? <span aria-hidden>⭐</span> : null}
                    {isTrail && !isStar && !hasTurtle ? (
                      <span className="size-2 rounded-full bg-[hsl(var(--accent-sky))]" aria-hidden />
                    ) : null}
                    {hasTurtle ? (
                      <span className="flex flex-col items-center leading-none" aria-label={`turtle at ${x}, ${y}`}>
                        <ArrowUp
                          className="size-3 text-[hsl(var(--primary-strong))]"
                          style={{ transform: `rotate(${HEADING_DEG[turtle.heading]}deg)` }}
                          aria-hidden
                        />
                        <span aria-hidden>🐢</span>
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </div>
            {violation ? <p className="mt-2 text-sm font-bold text-warning">{violation}</p> : null}
          </section>

          <section aria-label="Your commands">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 className="text-xs font-extrabold uppercase tracking-widest text-muted-foreground">
                Your blocks <span className="font-normal normal-case">(top to bottom)</span>
              </h2>
              {program.length > 0 ? (
                <Button variant="ghost" className="min-h-12" onClick={() => { setProgram([]); reset(); }}>
                  <RotateCcw className="size-4" />
                  Clear
                </Button>
              ) : null}
            </div>

            <div
              className="mb-3 space-y-2 rounded-2xl border-2 border-dashed border-border p-2"
              aria-label="Program drop area"
              role="group"
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => dropInto(event, "root")}
            >
              {program.length === 0 ? (
                <p className="p-2 text-[15px] leading-snug text-muted-foreground">
                  Tap a block below (or drag it here) to start your program.
                </p>
              ) : (
                program.map((command, index) => (
                  <div key={index} className="rounded-xl border-2 border-border bg-muted/60 p-2">
                    <div className="flex items-center gap-2">
                      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-coral text-sm font-extrabold text-[#1B1206]">
                        {index + 1}
                      </span>
                      <span className="min-w-0 flex-1 text-[15px] font-bold">{commandLabel(command)}</span>
                      {command.op === "repeat" ? (
                        <span className="flex items-center gap-1">
                          <button
                            type="button"
                            aria-label="Repeat fewer times"
                            className="focus-ring grid size-11 place-items-center rounded-lg bg-card text-lg font-extrabold hover:bg-secondary"
                            onClick={() => changeTimes(index, -1)}
                          >
                            −
                          </button>
                          <button
                            type="button"
                            aria-label="Repeat more times"
                            className="focus-ring grid size-11 place-items-center rounded-lg bg-card text-lg font-extrabold hover:bg-secondary"
                            onClick={() => changeTimes(index, 1)}
                          >
                            +
                          </button>
                        </span>
                      ) : null}
                      <button
                        type="button"
                        aria-label="Remove block"
                        className="focus-ring grid size-11 place-items-center rounded-lg bg-card text-muted-foreground hover:bg-secondary hover:text-foreground"
                        onClick={() => removeRoot(index)}
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>

                    {command.op === "repeat" ? (
                      <div
                        className="mt-2 space-y-1 rounded-lg border border-border bg-card p-2"
                        aria-label="Repeat body drop area"
                        role="group"
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={(event) => {
                          event.stopPropagation();
                          dropInto(event, index);
                        }}
                      >
                        {command.body.length === 0 ? (
                          <p className="text-[13px] text-muted-foreground">Empty repeat. Add blocks below.</p>
                        ) : (
                          command.body.map((inner, bodyIndex) => (
                            <div key={bodyIndex} className="flex items-center gap-2">
                              <span className="min-w-0 flex-1 text-[14px] font-semibold">{commandLabel(inner)}</span>
                              <button
                                type="button"
                                aria-label="Remove block from repeat"
                                className="focus-ring grid size-11 place-items-center rounded-lg bg-card text-muted-foreground hover:bg-secondary"
                                onClick={() => removeFromBody(index, bodyIndex)}
                              >
                                <Trash2 className="size-3.5" />
                              </button>
                            </div>
                          ))
                        )}
                        <div className="flex flex-wrap gap-1 pt-1">
                          <button type="button" className="focus-ring min-h-11 rounded-lg border-2 border-border bg-secondary px-3 text-[13px] font-bold" onClick={() => addToBody(index, { op: "forward", steps: 1 })}>
                            + Forward 1
                          </button>
                          <button type="button" className="focus-ring min-h-11 rounded-lg border-2 border-border bg-secondary px-3 text-[13px] font-bold" onClick={() => addToBody(index, { op: "forward", steps: 2 })}>
                            + Forward 2
                          </button>
                          <button type="button" className="focus-ring min-h-11 rounded-lg border-2 border-border bg-secondary px-3 text-[13px] font-bold" onClick={() => addToBody(index, { op: "forward", steps: 4 })}>
                            + Forward 4
                          </button>
                          <button type="button" className="focus-ring min-h-11 rounded-lg border-2 border-border bg-secondary px-3 text-[13px] font-bold" onClick={() => addToBody(index, { op: "forward", steps: 5 })}>
                            + Forward 5
                          </button>
                          <button type="button" className="focus-ring min-h-11 rounded-lg border-2 border-border bg-secondary px-3 text-[13px] font-bold" onClick={() => addToBody(index, { op: "turn", dir: "left" })}>
                            + Turn left
                          </button>
                          <button type="button" className="focus-ring min-h-11 rounded-lg border-2 border-border bg-secondary px-3 text-[13px] font-bold" onClick={() => addToBody(index, { op: "turn", dir: "right" })}>
                            + Turn right
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                ))
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <PaletteButton command={{ op: "forward", steps: 1 }} label="Forward 1" onAdd={addRoot} onDragStart={dragStart} />
              <PaletteButton command={{ op: "forward", steps: 2 }} label="Forward 2" onAdd={addRoot} onDragStart={dragStart} />
              <PaletteButton command={{ op: "forward", steps: 4 }} label="Forward 4" onAdd={addRoot} onDragStart={dragStart} />
              <PaletteButton command={{ op: "forward", steps: 5 }} label="Forward 5" onAdd={addRoot} onDragStart={dragStart} />
              <PaletteButton command={{ op: "forward", steps: 10 }} label="Forward 10" onAdd={addRoot} onDragStart={dragStart} />
              <PaletteButton command={{ op: "turn", dir: "left" }} label="Turn left" onAdd={addRoot} onDragStart={dragStart} />
              <PaletteButton command={{ op: "turn", dir: "right" }} label="Turn right" onAdd={addRoot} onDragStart={dragStart} />
              <PaletteButton command={{ op: "repeat", times: 4, body: [] }} label="Repeat 4 ×" onAdd={addRoot} onDragStart={dragStart} />
            </div>

            {program.length > 0 ? (
              <details className="mt-3 rounded-2xl border-2 border-border bg-card p-2">
                <summary className="focus-ring flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl px-2 text-[14px] font-bold text-muted-foreground [&::-webkit-details-marker]:hidden">
                  Peek behind the blocks
                </summary>
                <pre className="mt-2 overflow-x-auto rounded-xl bg-muted p-3 font-mono text-[13px] leading-relaxed">
                  {program.map(pseudoLine).join("\n")}
                </pre>
              </details>
            ) : null}
          </section>
        </div>
      </div>

      <div className="shrink-0 border-t border-border pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => void run()} disabled={busy || checking || program.length === 0}>
            {busy ? <Loader2 className="size-5 animate-spin" /> : <Play className="size-5" />}
            Run
          </Button>
          {trace ? (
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

function PaletteButton({
  command,
  label,
  onAdd,
  onDragStart,
}: {
  command: TurtleCommand;
  label: string;
  onAdd: (command: TurtleCommand) => void;
  onDragStart: (event: React.DragEvent, command: TurtleCommand) => void;
}) {
  return (
    <button
      type="button"
      draggable
      onDragStart={(event) => onDragStart(event, command)}
      onClick={() => onAdd(command)}
      className="focus-ring min-h-14 rounded-2xl border-2 border-border bg-card px-3 text-[15px] font-bold transition-colors hover:border-accent-coral/40 hover:bg-secondary active:translate-y-0.5"
    >
      {label}
    </button>
  );
}
