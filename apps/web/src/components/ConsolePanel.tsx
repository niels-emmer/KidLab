import { Eraser, Terminal } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ConsoleEntry } from "@/components/SandboxPreview";

const LEVEL_STYLES: Record<ConsoleEntry["level"], string> = {
  log: "text-slate-300",
  info: "text-sky-300",
  warn: "text-amber-300",
  error: "text-rose-400",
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
  return (
    <div
      className={cn(
        "flex min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-slate-950",
        className,
      )}
      aria-label="Console output"
    >
      <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-3 py-1.5">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-300">
          <Terminal className="size-3.5" />
          Console
          {entries.length > 0 ? (
            <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] text-slate-300">
              {entries.length}
            </span>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onClear}
          disabled={!onClear || entries.length === 0}
          className="focus-ring inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-slate-400 hover:bg-white/10 hover:text-slate-200 disabled:opacity-40"
        >
          <Eraser className="size-3" />
          Clear
        </button>
      </div>
      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto p-3 font-mono text-[12.5px] leading-relaxed">
        {entries.length === 0 ? (
          <p className="text-slate-500">
            Console output appears here when your code runs.
          </p>
        ) : (
          <ul className="space-y-1">
            {entries.map((entry) => (
              <li key={entry.id} className={cn("whitespace-pre-wrap break-words", LEVEL_STYLES[entry.level])}>
                <span className="mr-2 select-none text-slate-600">
                  {entry.level === "error" ? "✕" : entry.level === "warn" ? "!" : "›"}
                </span>
                {entry.text}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
