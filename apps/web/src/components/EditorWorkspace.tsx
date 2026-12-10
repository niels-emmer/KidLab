import * as React from "react";
import { Code2, Eye, Terminal } from "lucide-react";
import { cn } from "@/lib/utils";
import { clamp } from "@/lib/utils";
import { ConsolePanel } from "@/components/ConsolePanel";
import type { ConsoleEntry } from "@/components/SandboxPreview";

export type WorkspacePane = "code" | "preview" | "console";

const PANES: { value: WorkspacePane; label: string; icon: React.ReactNode }[] = [
  { value: "code", label: "Code", icon: <Code2 className="size-4" /> },
  { value: "preview", label: "Preview", icon: <Eye className="size-4" /> },
  { value: "console", label: "Console", icon: <Terminal className="size-4" /> },
];

interface EditorWorkspaceProps {
  editor: React.ReactNode;
  preview: React.ReactNode;
  consoleEntries: ConsoleEntry[];
  onClearConsole?: () => void;
  pane: WorkspacePane;
  onPaneChange: (pane: WorkspacePane) => void;
  resizable?: boolean;
  className?: string;
  toolbar?: React.ReactNode;
}

export function EditorWorkspace({
  editor,
  preview,
  consoleEntries,
  onClearConsole,
  pane,
  onPaneChange,
  resizable = false,
  className,
  toolbar,
}: EditorWorkspaceProps) {
  const [split, setSplit] = React.useState(50);
  const containerRef = React.useRef<HTMLDivElement>(null);

  function beginDrag(event: React.PointerEvent) {
    if (!resizable) return;
    event.preventDefault();
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const move = (ev: PointerEvent) => {
      const pct = ((ev.clientX - rect.left) / rect.width) * 100;
      setSplit(clamp(pct, 28, 72));
    };
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
  }

  function onDividerKey(event: React.KeyboardEvent) {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      setSplit((value) => clamp(value - 4, 28, 72));
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      setSplit((value) => clamp(value + 4, 28, 72));
    }
  }

  return (
    <div className={cn("flex min-h-0 flex-col gap-3", className)}>
      {toolbar ? <div className="shrink-0">{toolbar}</div> : null}

      <div
        role="tablist"
        aria-label="Workspace panes"
        className="flex items-center gap-1 rounded-xl bg-muted p-1 lg:hidden"
      >
        {PANES.map((item) => (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={pane === item.value}
            onClick={() => onPaneChange(item.value)}
            className={cn(
              "focus-ring flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-sm font-semibold transition-colors",
              pane === item.value
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
      </div>

      <div
        ref={containerRef}
        className="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row"
        style={{ "--split": `${split}%` } as React.CSSProperties}
      >
        <div
          className={cn(
            "min-h-0 overflow-hidden rounded-xl border border-border",
            "h-[52vh] lg:h-auto lg:w-[var(--split)] lg:flex-none",
            pane === "code" ? "flex flex-col" : "hidden lg:flex lg:flex-col",
          )}
        >
          {editor}
        </div>

        {resizable ? (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize editor and preview"
            aria-valuenow={Math.round(split)}
            aria-valuemin={28}
            aria-valuemax={72}
            tabIndex={0}
            onPointerDown={beginDrag}
            onKeyDown={onDividerKey}
            className="focus-ring hidden w-1.5 shrink-0 cursor-col-resize touch-none items-center justify-center rounded-full bg-border transition-colors hover:bg-primary/40 lg:flex"
          >
            <span className="h-8 w-0.5 rounded-full bg-muted-foreground/40" />
          </div>
        ) : null}

        <div
          className={cn(
            "min-h-0 flex-1 flex-col gap-3",
            pane === "preview" || pane === "console" ? "flex" : "hidden lg:flex",
          )}
        >
          <div
            className={cn(
              "min-h-0 flex-1 overflow-hidden rounded-xl border border-border bg-white",
              "h-[52vh] lg:h-auto",
              pane === "console" && "hidden lg:block",
            )}
          >
            {preview}
          </div>
          <ConsolePanel
            entries={consoleEntries}
            onClear={onClearConsole}
            className={cn(
              "shrink-0",
              pane === "console" ? "h-[52vh] flex-1 lg:h-40 lg:flex-none" : "hidden lg:flex lg:h-40",
            )}
          />
        </div>
      </div>
    </div>
  );
}
