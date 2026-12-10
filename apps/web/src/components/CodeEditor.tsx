import * as React from "react";
import { basicSetup } from "codemirror";
import { EditorView } from "@codemirror/view";
import { EditorState } from "@codemirror/state";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { javascript } from "@codemirror/lang-javascript";
import { linter, type Diagnostic } from "@codemirror/lint";
import { oneDark } from "@codemirror/theme-one-dark";
import { cn } from "@/lib/utils";
import type { ProjectFiles } from "@/lib/api";

export type EditorFile = keyof ProjectFiles;

const FILE_LABELS: Record<EditorFile, string> = {
  html: "HTML",
  css: "CSS",
  js: "JS",
};

const FILES: EditorFile[] = ["html", "css", "js"];

function languageFor(file: EditorFile) {
  if (file === "html") return html();
  if (file === "css") return css();
  return javascript();
}

/** Basic JS syntax diagnostics: parsing with `new Function` never executes the code. */
function jsDiagnostics(view: EditorView): Diagnostic[] {
  const code = view.state.doc.toString();
  if (!code.trim()) return [];
  try {
    // Parse only. The function body is never called.
    new Function(code);
    return [];
  } catch (error) {
    const err = error as Error;
    const message = err.message || "Syntax error";
    let line = 1;
    let column = 1;

    const stackMatch = /<anonymous>:(\d+):(\d+)/.exec(err.stack ?? "");
    if (stackMatch) {
      line = Number(stackMatch[1]);
      column = Number(stackMatch[2]);
    } else {
      const lineMatch = /line (\d+)/i.exec(message);
      if (lineMatch) line = Number(lineMatch[1]);
    }

    if (!Number.isFinite(line) || line < 1) line = 1;
    line = Math.min(line, view.state.doc.lines);
    const lineInfo = view.state.doc.line(line);
    const from = Math.min(lineInfo.from + Math.max(column - 1, 0), lineInfo.to);
    return [
      {
        from,
        to: Math.min(from + 1, lineInfo.to),
        severity: "error",
        message,
      },
    ];
  }
}

const editorTheme = EditorView.theme({
  "&": { height: "100%", fontSize: "13.5px" },
  ".cm-scroller": { overflow: "auto" },
  ".cm-content": { padding: "10px 0" },
  ".cm-gutters": { borderRight: "1px solid rgba(255,255,255,0.08)" },
});

interface CodeEditorProps {
  files: ProjectFiles;
  active: EditorFile;
  onChange: (file: EditorFile, value: string) => void;
  onActiveChange?: (file: EditorFile) => void;
  readOnly?: boolean;
  className?: string;
  showTabs?: boolean;
}

export function CodeEditor({
  files,
  active,
  onChange,
  onActiveChange,
  readOnly = false,
  className,
  showTabs = true,
}: CodeEditorProps) {
  const hostRef = React.useRef<HTMLDivElement>(null);
  const viewRef = React.useRef<EditorView | null>(null);
  const filesRef = React.useRef(files);
  filesRef.current = files;
  const onChangeRef = React.useRef(onChange);
  onChangeRef.current = onChange;
  const activeRef = React.useRef(active);
  activeRef.current = active;

  React.useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const extensions = [
      basicSetup,
      editorTheme,
      languageFor(active),
      oneDark,
      EditorView.updateListener.of((update) => {
        if (update.docChanged) {
          onChangeRef.current(activeRef.current, update.state.doc.toString());
        }
      }),
    ];
    if (active === "js") {
      extensions.push(linter(jsDiagnostics, { delay: 500 }));
    }
    if (readOnly) {
      extensions.push(EditorState.readOnly.of(true), EditorView.editable.of(false));
    }

    const view = new EditorView({
      parent: host,
      state: EditorState.create({ doc: filesRef.current[active], extensions }),
    });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
  }, [active, readOnly]);

  // Keep the document in sync when code changes from outside (explorer, restore, templates).
  React.useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== files[active]) {
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: files[active] },
      });
    }
  }, [files, active]);

  return (
    <div className={cn("flex h-full min-h-0 flex-col overflow-hidden", className)}>
      {showTabs ? (
        <div
          role="tablist"
          aria-label="Code files"
          className="flex shrink-0 items-center gap-1 border-b border-border bg-slate-900 px-2 py-1.5"
        >
          {FILES.map((file) => (
            <button
              key={file}
              type="button"
              role="tab"
              aria-selected={active === file}
              onClick={() => onActiveChange?.(file)}
              className={cn(
                "focus-ring rounded-md px-3 py-1.5 text-xs font-bold uppercase tracking-wide transition-colors",
                active === file
                  ? "bg-white/15 text-white"
                  : "text-slate-400 hover:bg-white/10 hover:text-slate-200",
              )}
            >
              {FILE_LABELS[file]}
            </button>
          ))}
          {readOnly ? (
            <span className="ml-auto pr-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Read only
            </span>
          ) : null}
        </div>
      ) : null}
      <div ref={hostRef} className="min-h-0 flex-1 overflow-hidden" />
    </div>
  );
}
