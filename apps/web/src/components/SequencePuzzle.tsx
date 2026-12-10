import * as React from "react";
import { ArrowDown, ArrowUp, GripVertical, Loader2, RotateCcw } from "lucide-react";
import { api, type ChallengeCheckResponse, type ProjectFiles, type SequencePuzzle } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { ReadAloud } from "@/components/ReadAloud";
import { cn } from "@/lib/utils";

const EMPTY_FILES: ProjectFiles = { html: "", css: "", js: "" };

interface SequencePuzzleProps {
  slug: string;
  puzzle: SequencePuzzle;
  checkSignal: number;
  onResult: (result: ChallengeCheckResponse | null) => void;
}

/**
 * Put the steps in order. Drag with the handle, or use the big up/down buttons.
 * The answer key never reaches this component; the server grades the order.
 */
export function SequencePuzzle({ slug, puzzle, checkSignal, onResult }: SequencePuzzleProps) {
  const initialOrder = React.useMemo(() => puzzle.items.map((item) => item.id), [puzzle.items]);
  const [order, setOrder] = React.useState<string[]>(initialOrder);
  const [dragIndex, setDragIndex] = React.useState<number | null>(null);
  const [checking, setChecking] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const byId = React.useMemo(() => new Map(puzzle.items.map((item) => [item.id, item])), [puzzle.items]);

  function reset() {
    setOrder(initialOrder);
    setError(null);
    onResult(null);
  }

  function move(index: number, direction: -1 | 1) {
    setOrder((current) => {
      const next = index + direction;
      if (next < 0 || next >= current.length) return current;
      const copy = [...current];
      copy[index] = copy[next];
      copy[next] = current[index];
      return copy;
    });
    setError(null);
    onResult(null);
  }

  function dropOn(targetIndex: number) {
    if (dragIndex === null || dragIndex === targetIndex) return;
    setOrder((current) => {
      const copy = [...current];
      const [moved] = copy.splice(dragIndex, 1);
      copy.splice(targetIndex, 0, moved);
      return copy;
    });
    setDragIndex(null);
    setError(null);
    onResult(null);
  }

  React.useEffect(() => {
    if (checkSignal === 0) return;
    let cancelled = false;
    setChecking(true);
    setError(null);
    api
      .checkChallenge(slug, EMPTY_FILES, { order })
      .then((response) => {
        if (!cancelled) onResult(response);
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

  return (
    <div className="flex min-h-0 flex-col gap-3 lg:h-full">
      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto pr-1 max-lg:overflow-visible">
        <div className="rounded-2xl border-2 border-border bg-card p-4">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[17px] font-extrabold text-primary">{puzzle.prompt}</p>
            <ReadAloud compact text={puzzle.prompt} label="Read the question" />
          </div>
          <p className="mt-1 text-[14px] text-muted-foreground">
            Drag a step, or use the up and down buttons. First step goes at the top.
          </p>
        </div>

        <ol className="mt-3 space-y-2" aria-label="Steps in your order">
          {order.map((id, index) => {
            const item = byId.get(id);
            if (!item) return null;
            return (
              <li
                key={id}
                draggable
                onDragStart={() => setDragIndex(index)}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  dropOn(index);
                }}
                className={cn(
                  "flex items-center gap-2 rounded-2xl border-2 bg-card p-2",
                  dragIndex === index ? "border-accent-coral" : "border-border",
                )}
              >
                <span
                  className="grid size-10 shrink-0 cursor-grab place-items-center rounded-xl bg-muted text-muted-foreground"
                  aria-hidden
                >
                  <GripVertical className="size-5" />
                </span>
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-coral text-sm font-extrabold text-[#1B1206]">
                  {index + 1}
                </span>
                <span className="text-2xl leading-none" aria-hidden>
                  {item.emoji}
                </span>
                <span className="min-w-0 flex-1 text-[16px] font-bold">{item.label}</span>
                <span className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    aria-label={`Move ${item.label} up`}
                    className="focus-ring grid size-12 place-items-center rounded-xl bg-card hover:bg-secondary disabled:opacity-30"
                    onClick={() => move(index, -1)}
                    disabled={index === 0}
                  >
                    <ArrowUp className="size-5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${item.label} down`}
                    className="focus-ring grid size-12 place-items-center rounded-xl bg-card hover:bg-secondary disabled:opacity-30"
                    onClick={() => move(index, 1)}
                    disabled={index === order.length - 1}
                  >
                    <ArrowDown className="size-5" />
                  </button>
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="shrink-0 border-t border-border pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={reset} disabled={checking}>
            <RotateCcw className="size-4" />
            Shuffle back
          </Button>
          {checking ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Checking…
            </p>
          ) : null}
          {error ? <p className="text-sm font-semibold text-destructive">{error}</p> : null}
        </div>
      </div>
    </div>
  );
}
