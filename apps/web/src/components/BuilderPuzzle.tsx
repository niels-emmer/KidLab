import * as React from "react";
import { CheckCircle2, Loader2, Play, RotateCcw, XCircle } from "lucide-react";
import {
  api,
  type BuilderPlacement,
  type BuilderPuzzle,
  type ChallengeCheckResponse,
  type ProjectFiles,
} from "@/lib/api";
import { Button } from "@/components/ui/button";
import { ReadAloud } from "@/components/ReadAloud";
import { cn } from "@/lib/utils";

const EMPTY_FILES: ProjectFiles = { html: "", css: "", js: "" };

interface BuilderPuzzleProps {
  slug: string;
  puzzle: BuilderPuzzle;
  checkSignal: number;
  onResult: (result: ChallengeCheckResponse | null) => void;
}

/**
 * Drag objects between rooms and compose one WHEN … [and/or] … THEN … sentence.
 * Tap-to-move and a room-button row keep it usable without a mouse.
 */
export function BuilderPuzzle({ slug, puzzle, checkSignal, onResult }: BuilderPuzzleProps) {
  const [placement, setPlacement] = React.useState<BuilderPlacement>(() => {
    const initial: BuilderPlacement = {};
    for (const object of puzzle.scene.objects) initial[object.id] = object.room;
    return initial;
  });
  const [selectedObject, setSelectedObject] = React.useState<string | null>(null);
  const [atoms, setAtoms] = React.useState<string[]>([]);
  const [joiner, setJoiner] = React.useState<"and" | "or">("and");
  const [actionId, setActionId] = React.useState<string>("");
  const [preview, setPreview] = React.useState<BuilderPlacement | null>(null);
  const [simInfo, setSimInfo] = React.useState<{ whenHolds: boolean; goalMet: boolean; detail: string } | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [checking, setChecking] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const effectiveJoiner = puzzle.joiner === "both" ? joiner : puzzle.joiner;

  function resetPreview() {
    setPreview(null);
    setSimInfo(null);
    setError(null);
    onResult(null);
  }

  function moveObject(objectId: string, roomId: string) {
    setPlacement((current) => ({ ...current, [objectId]: roomId }));
    setPreview(null);
    setSimInfo(null);
    onResult(null);
  }

  function toggleAtom(id: string) {
    setAtoms((current) => {
      if (current.includes(id)) return current.filter((a) => a !== id);
      if (current.length >= 2) return [current[1], id];
      return [...current, id];
    });
    resetPreview();
  }

  function buildRule() {
    return { atoms, joiner: effectiveJoiner, action: actionId || undefined };
  }

  async function run() {
    setBusy(true);
    setError(null);
    try {
      const response = await api.simulatePuzzle(slug, { objects: placement, rule: buildRule() });
      if (response.kind !== "builder") return;
      setPreview(response.rooms);
      setSimInfo({ whenHolds: response.whenHolds, goalMet: response.goalMet, detail: response.detail });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not run the rule.");
    } finally {
      setBusy(false);
    }
  }

  React.useEffect(() => {
    if (checkSignal === 0) return;
    let cancelled = false;
    setChecking(true);
    setError(null);
    api
      .checkChallenge(slug, EMPTY_FILES, { objects: placement, rule: buildRule() })
      .then((response) => {
        if (cancelled) return;
        onResult(response);
        return api.simulatePuzzle(slug, { objects: placement, rule: buildRule() }).then((simulation) => {
          if (cancelled || simulation.kind !== "builder") return;
          setPreview(simulation.rooms);
          setSimInfo({ whenHolds: simulation.whenHolds, goalMet: simulation.goalMet, detail: simulation.detail });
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

  const shown = preview ?? placement;
  const selectedAtomDefs = atoms
    .map((id) => puzzle.atoms.find((a) => a.id === id))
    .filter((a): a is NonNullable<typeof a> => Boolean(a));
  const selectedAction = puzzle.actions.find((a) => a.id === actionId);

  return (
    <div className="flex min-h-0 flex-col gap-3 lg:h-full">
      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto pr-1 max-lg:overflow-visible">
        <div className="rounded-2xl border-2 border-border bg-card p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[15px] text-muted-foreground">{puzzle.intro}</p>
              <p className="mt-1 text-[17px] font-extrabold text-primary">🎯 {puzzle.goal.description}</p>
            </div>
            <ReadAloud compact text={`${puzzle.intro} ${puzzle.goal.description}`} label="Read the goal" />
          </div>
        </div>

        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          <section aria-label="The scene">
            <h2 className="mb-2 text-xs font-extrabold uppercase tracking-widest text-muted-foreground">
              The scene <span className="font-normal normal-case">(drag or tap objects)</span>
            </h2>
            <div className="grid grid-cols-2 gap-2">
              {puzzle.scene.rooms.map((room) => {
                const roomObjects = puzzle.scene.objects.filter((object) => shown[object.id] === room.id);
                return (
                  <div
                    key={room.id}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => {
                      event.preventDefault();
                      const id = event.dataTransfer.getData("text/plain");
                      if (id) moveObject(id, room.id);
                    }}
                    className="min-h-[112px] rounded-2xl border-2 border-border bg-muted/40 p-3"
                  >
                    <div className="flex items-center gap-2">
                      <span aria-hidden className="text-2xl leading-none">
                        {room.emoji}
                      </span>
                      <h3 className="text-[15px] font-extrabold">{room.label}</h3>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {roomObjects.length === 0 ? (
                        <span className="text-[13px] text-muted-foreground">empty</span>
                      ) : (
                        roomObjects.map((object) => (
                          <button
                            key={object.id}
                            type="button"
                            draggable
                            onDragStart={(event) => {
                              event.dataTransfer.setData("text/plain", object.id);
                              event.dataTransfer.effectAllowed = "move";
                            }}
                            onClick={() => setSelectedObject((current) => (current === object.id ? null : object.id))}
                            aria-pressed={selectedObject === object.id}
                            className={cn(
                              "focus-ring flex min-h-12 items-center gap-1.5 rounded-xl border-2 px-3 text-[15px] font-bold",
                              selectedObject === object.id
                                ? "border-accent-coral bg-accent-coral-soft"
                                : "border-border bg-card hover:border-accent-coral/40",
                            )}
                          >
                            <span aria-hidden className="text-xl leading-none">
                              {object.emoji}
                            </span>
                            {object.label}
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {selectedObject ? (
              <div className="mt-2 rounded-2xl border-2 border-dashed border-border bg-card p-3">
                <p className="text-[13px] font-bold text-muted-foreground">
                  Move {puzzle.scene.objects.find((o) => o.id === selectedObject)?.label} to:
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {puzzle.scene.rooms.map((room) => {
                    const current = shown[selectedObject];
                    return (
                      <button
                        key={room.id}
                        type="button"
                        onClick={() => moveObject(selectedObject, room.id)}
                        disabled={current === room.id}
                        className={cn(
                          "focus-ring min-h-12 rounded-xl border-2 px-3 text-[14px] font-bold",
                          current === room.id
                            ? "border-success/50 bg-success-soft text-success"
                            : "border-border bg-secondary hover:border-accent-coral/40",
                        )}
                      >
                        {room.emoji} {room.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </section>

          <section aria-label="Your rule">
            <h2 className="mb-2 text-xs font-extrabold uppercase tracking-widest text-muted-foreground">
              Your rule
            </h2>
            <div className="rounded-2xl border-2 border-border bg-card p-3">
              <div className="flex flex-wrap items-center gap-2 text-[15px] font-extrabold">
                <span className="rounded-lg bg-[hsl(var(--secondary))] px-2 py-1">WHEN</span>
                {selectedAtomDefs.length === 0 ? (
                  <span className="font-normal text-muted-foreground">pick a chip…</span>
                ) : (
                  selectedAtomDefs.map((atom, index) => (
                    <React.Fragment key={atom.id}>
                      {index > 0 ? (
                        <span className="rounded-lg bg-accent-sunshine-soft px-2 py-1 text-warning uppercase">
                          {effectiveJoiner}
                        </span>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => toggleAtom(atom.id)}
                        className="focus-ring inline-flex min-h-11 items-center rounded-lg border-2 border-accent-coral/50 bg-accent-coral-soft px-2 py-1 text-[14px]"
                      >
                        {atom.label}
                      </button>
                    </React.Fragment>
                  ))
                )}
                <span className="rounded-lg bg-[hsl(var(--secondary))] px-2 py-1">THEN</span>
                <span className="rounded-lg border-2 border-border bg-muted px-2 py-1 text-[14px] font-semibold">
                  {selectedAction ? selectedAction.label : "pick an action…"}
                </span>
              </div>

              {puzzle.joiner === "both" ? (
                <div className="mt-3 flex items-center gap-2">
                  <span className="text-[13px] font-bold text-muted-foreground">Join the chips with:</span>
                  {(["and", "or"] as const).map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => {
                        setJoiner(option);
                        resetPreview();
                      }}
                      aria-pressed={joiner === option}
                      className={cn(
                        "focus-ring min-h-11 rounded-xl border-2 px-4 text-[14px] font-extrabold uppercase",
                        joiner === option
                          ? "border-accent-coral bg-accent-coral text-[#1B1206]"
                          : "border-border bg-card",
                      )}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <h3 className="mb-1 mt-3 text-xs font-extrabold uppercase tracking-widest text-muted-foreground">
              WHEN chips
            </h3>
            <div className="grid gap-2">
              {puzzle.atoms.map((atom) => {
                const selected = atoms.includes(atom.id);
                return (
                  <button
                    key={atom.id}
                    type="button"
                    onClick={() => toggleAtom(atom.id)}
                    aria-pressed={selected}
                    className={cn(
                      "focus-ring min-h-12 rounded-2xl border-2 px-3 text-left text-[15px] font-semibold",
                      selected
                        ? "border-accent-coral bg-accent-coral-soft"
                        : "border-border bg-card hover:border-accent-coral/40 hover:bg-secondary",
                    )}
                  >
                    {atom.label}
                  </button>
                );
              })}
            </div>

            <h3 className="mb-1 mt-3 text-xs font-extrabold uppercase tracking-widest text-muted-foreground">
              THEN actions
            </h3>
            <div className="grid gap-2">
              {puzzle.actions.map((action) => {
                const selected = actionId === action.id;
                return (
                  <button
                    key={action.id}
                    type="button"
                    onClick={() => {
                      setActionId(action.id);
                      resetPreview();
                    }}
                    aria-pressed={selected}
                    className={cn(
                      "focus-ring min-h-12 rounded-2xl border-2 px-3 text-left text-[15px] font-semibold",
                      selected
                        ? "border-accent-coral bg-accent-coral-soft"
                        : "border-border bg-card hover:border-accent-coral/40 hover:bg-secondary",
                    )}
                  >
                    {action.label}
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {simInfo ? (
          <div
            className={cn(
              "mt-3 flex items-start gap-2 rounded-2xl border-2 p-3 text-[15px]",
              simInfo.goalMet
                ? "border-success/40 bg-success-soft text-success"
                : "border-warning-fill/50 bg-accent-sunshine-soft text-warning",
            )}
          >
            {simInfo.goalMet ? (
              <CheckCircle2 className="mt-0.5 size-5 shrink-0" />
            ) : (
              <XCircle className="mt-0.5 size-5 shrink-0" />
            )}
            <div>
              <p className="font-extrabold">{simInfo.goalMet ? "Goal met!" : "Not yet."}</p>
              <p className="text-[14px] font-semibold text-foreground">{simInfo.detail}</p>
              <p className="text-[13px] font-semibold text-muted-foreground">
                WHEN is {simInfo.whenHolds ? "true" : "false"} in this scene.
              </p>
            </div>
          </div>
        ) : null}
      </div>

      <div className="shrink-0 border-t border-border pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => void run()} disabled={busy || checking || atoms.length === 0 || !actionId}>
            {busy ? <Loader2 className="size-5 animate-spin" /> : <Play className="size-5" />}
            Run
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              const initial: BuilderPlacement = {};
              for (const object of puzzle.scene.objects) initial[object.id] = object.room;
              setPlacement(initial);
              setAtoms([]);
              setActionId("");
              setJoiner("and");
              setSelectedObject(null);
              resetPreview();
            }}
          >
            <RotateCcw className="size-4" />
            Reset
          </Button>
          {error ? <p className="text-sm font-semibold text-destructive">{error}</p> : null}
        </div>
      </div>
    </div>
  );
}
