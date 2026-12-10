import * as React from "react";
import { ChevronDown, Eraser, Terminal } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ConsoleEntry } from "@/components/SandboxPreview";

const LEVEL_STYLES: Record<ConsoleEntry["level"], string> = {
  log: "text-foreground",
  info: "text-[hsl(var(--accent-sky))]",
  warn: "text-warning",
  error: "text-destructive",
};

const LEVEL_ICONS: Record<ConsoleEntry["level"], string> = {
  log: "›",
  info: "i",
  warn: "!",
  error: "✕",
};

export function ConsolePanel({
  entries,
  onClear,
  className,
}: {
  entries: ConsoleEntry[];
  onClear?: () => void;
  className?: string;
}) {
  const [open, setOpen] = React.useState(true);

  return (
    <div
      className={cn(
        "flex min-h-0 flex-col overflow-hidden rounded-2xl border-2 border-border bg-card",
        open ? "h-40" : "h-auto",
        className,
      )}
      aria-label="Console output"
    >
      <div className="flex shrink-0 items-center justify-between border-b border-border bg-muted/70 px-2 py-1">
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          className="focus-ring flex min-h-12 items-center gap-2 rounded-lg px-2 text-sm font-extrabold uppercase tracking-wide text-muted-foreground hover:text-foreground"
        >
          <Terminal className="size-4" />
          Console
          {entries.length > 0 ? (
            <span className="rounded-full bg-secondary px-2 py-0.5 text-xs text-secondary-foreground">
              {entries.length}
            </span>
          ) : null}
          <ChevronDown
            className={cn("size-4 transition-transform", open ? "rotate-180" : "")}
            aria-hidden
          />
        </button>
        <button
          type="button"
          onClick={onClear}
          disabled={!onClear || entries.length === 0}
          className="focus-ring flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-bold text-muted-foreground hover:bg-card hover:text-foreground disabled:opacity-40"
        >
          <Eraser className="size-4" />
          Clear
        </button>
      </div>
      {open ? (
        <div
          className="scrollbar-thin min-h-0 flex-1 overflow-y-auto p-3 font-mono text-[15px] leading-relaxed"
          aria-live="polite"
        >
          {entries.length === 0 ? (
            <p className="text-muted-foreground">Your messages will show up here.</p>
          ) : (
            <ul className="space-y-1.5">
              {entries.map((entry) => (
                <li
                  key={entry.id}
                  className={cn("flex gap-2 whitespace-pre-wrap break-words", LEVEL_STYLES[entry.level])}
                >
                  <span className="mt-0.5 select-none font-bold opacity-70" aria-hidden>
                    {LEVEL_ICONS[entry.level]}
                  </span>
                  <span>{entry.text}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
