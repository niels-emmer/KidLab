import * as React from "react";
import { cn } from "@/lib/utils";
import type { ProjectFiles } from "@/lib/api";

export type ConsoleLevel = "log" | "error" | "warn" | "info";

export interface ConsoleEntry {
  id: number;
  level: ConsoleLevel;
  text: string;
  at: number;
}

interface SandboxPreviewProps {
  files: ProjectFiles;
  className?: string;
  title?: string;
  onConsole?: (entry: ConsoleEntry) => void;
  /** Fired when a new document is loaded into the iframe, so callers can reset their console. */
  onRun?: () => void;
}

let consoleId = 0;

/**
 * Injected into the sandboxed document before the user's script. It forwards
 * console output and runtime errors to the parent through postMessage.
 * No allow-same-origin: the iframe is treated as an opaque origin.
 */
const CONSOLE_BRIDGE = `
(function () {
  function stringify(value) {
    try {
      if (typeof value === "string") return value;
      if (typeof value === "undefined") return "undefined";
      if (value === null) return "null";
      if (typeof value === "object") return JSON.stringify(value);
      return String(value);
    } catch (err) {
      return String(value);
    }
  }
  function send(level, args) {
    try {
      var parts = [];
      for (var i = 0; i < args.length; i = i + 1) parts.push(stringify(args[i]));
      parent.postMessage({ type: "kidlab-console", level: level, args: parts }, "*");
    } catch (err) {}
  }
  var methods = ["log", "error", "warn", "info"];
  for (var i = 0; i < methods.length; i = i + 1) {
    (function (method) {
      var original = console[method];
      console[method] = function () {
        send(method, arguments);
        if (original) original.apply(console, arguments);
      };
    })(methods[i]);
  }
  window.onerror = function (message, source, line, column) {
    send("error", [message + " (line " + line + ")"]);
    return false;
  };
  window.addEventListener("unhandledrejection", function (event) {
    send("error", ["Unhandled promise rejection: " + stringify(event.reason)]);
  });
})();
`;

function escapeCloser(source: string, tag: "script" | "style"): string {
  const pattern = new RegExp(`</${tag}`, "gi");
  return source.replace(pattern, `<\\/${tag}`);
}

export function buildSrcdoc(files: ProjectFiles): string {
  const js = escapeCloser(files.js, "script");
  const css = escapeCloser(files.css, "style");
  return [
    "<!doctype html><html><head>",
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:;">`,
    `<style>${css}</style></head><body>${files.html}`,
    `<script>${CONSOLE_BRIDGE}\n${js}</script></body></html>`,
  ].join("");
}

export function SandboxPreview({ files, className, title, onConsole, onRun }: SandboxPreviewProps) {
  const iframeRef = React.useRef<HTMLIFrameElement>(null);
  const onConsoleRef = React.useRef(onConsole);
  onConsoleRef.current = onConsole;
  const onRunRef = React.useRef(onRun);
  onRunRef.current = onRun;

  const srcdoc = React.useMemo(
    () => buildSrcdoc(files),
    [files.html, files.css, files.js],
  );

  // Reset the caller's console before a fresh document starts logging.
  React.useLayoutEffect(() => {
    onRunRef.current?.();
  }, [srcdoc]);

  React.useLayoutEffect(() => {
    function handleMessage(event: MessageEvent) {
      const frame = iframeRef.current;
      if (!frame || event.source !== frame.contentWindow) return;
      const data = event.data as
        | { type?: string; level?: ConsoleLevel; args?: unknown }
        | undefined;
      if (!data || data.type !== "kidlab-console") return;
      const level: ConsoleLevel =
        data.level === "error" || data.level === "warn" || data.level === "info"
          ? data.level
          : "log";
      const args = Array.isArray(data.args) ? data.args : [];
      const text = args.map((arg) => String(arg)).join(" ");
      onConsoleRef.current?.({ id: ++consoleId, level, text, at: Date.now() });
    }

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  return (
    <iframe
      ref={iframeRef}
      title={title ?? "KidLab preview"}
      sandbox="allow-scripts"
      srcDoc={srcdoc}
      className={cn("h-full w-full border-0 bg-white", className)}
    />
  );
}
