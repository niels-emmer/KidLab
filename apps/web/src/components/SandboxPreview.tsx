import * as React from "react";
import { cn } from "@/lib/utils";
import type { ProjectFiles } from "@/lib/api";
import { handleKidlabSave } from "@/lib/export";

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
  /** Bakes the family sound preference into the injected `KIDLAB.soundOn`. */
  soundOn?: boolean;
  onConsole?: (entry: ConsoleEntry) => void;
  /** Fired when a new document is loaded into the iframe, so callers can reset their console. */
  onRun?: () => void;
  /**
   * Fired when sandbox code calls `KIDLAB.saveState(...)`. The parent debounces
   * this into `files.state`; the iframe is never reloaded by a state-only change,
   * so the child's live work is not interrupted.
   */
  onStateChange?: (state: Record<string, unknown>) => void;
}

let consoleId = 0;

/** Mirrors `MAX_STATE_BYTES` in apps/api/src/lib/validate.ts. */
export const MAX_SANDBOX_STATE_BYTES = 64 * 1024;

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

const SOUND_BRIDGE = `
(function () {
  var soundOn = __SOUND_ON__;
  var ctx = null;
  function unlockAudio() {
    if (!ctx) {
      try {
        var Ctor = window.AudioContext || window.webkitAudioContext;
        ctx = Ctor ? new Ctor() : null;
      } catch (err) { ctx = null; }
    }
    if (ctx && ctx.state === "suspended") {
      try { ctx.resume(); } catch (err) {}
    }
    return ctx;
  }
  function tone(freq, ms, type) {
    if (!soundOn) return;
    var ac = unlockAudio();
    if (!ac) return;
    var osc = ac.createOscillator();
    var gain = ac.createGain();
    var now = ac.currentTime;
    var dur = (ms || 150) / 1000;
    osc.type = type || "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.25, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }
  function beep() { tone(660, 140, "square"); }
  function chord(freqs) {
    var list = freqs || [];
    for (var i = 0; i < list.length; i = i + 1) {
      (function (f, delay) {
        setTimeout(function () { tone(f, 220, "sine"); }, delay);
      })(list[i], i * 60);
    }
  }
  function rand(n) { return Math.floor(Math.random() * (n || 10)); }
  function pick(list) { return list[rand(list.length)]; }
  function shuffle(list) {
    var out = list.slice();
    for (var i = out.length - 1; i > 0; i = i - 1) {
      var j = rand(i + 1);
      var tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }
  function exportPng(canvas, name) {
    try {
      if (!canvas || typeof canvas.toDataURL !== "function") return;
      parent.postMessage(
        {
          type: "kidlab-save",
          dataUrl: canvas.toDataURL("image/png"),
          filename: String(name || "kidlab-artwork")
        },
        "*"
      );
    } catch (err) {}
  }
  function saveState(state) {
    try {
      parent.postMessage({ type: "kidlab-state", state: state }, "*");
    } catch (err) {}
  }
  window.KIDLAB = {
    soundOn: soundOn,
    initialState: __INITIAL_STATE__,
    unlockAudio: unlockAudio,
    tone: tone,
    beep: beep,
    chord: chord,
    rand: rand,
    pick: pick,
    shuffle: shuffle,
    exportPng: exportPng,
    saveState: saveState
  };
})();
`;

function escapeCloser(source: string, tag: "script" | "style"): string {
  const pattern = new RegExp(`</${tag}`, "gi");
  return source.replace(pattern, `<\\/${tag}`);
}

/**
 * Serializes sandbox state for injection into the KIDLAB prelude. `\u003c`
 * prevents a value containing `</script>` from closing the injected script tag;
 * replacing with a function keeps `$` sequences in the JSON literal.
 */
function embedState(state: ProjectFiles["state"]): string {
  return JSON.stringify(state ?? null).replace(/</g, "\\u003c");
}

export function buildSrcdoc(files: ProjectFiles, soundOn = false): string {
  const js = escapeCloser(files.js, "script");
  const css = escapeCloser(files.css, "style");
  const soundBridge = SOUND_BRIDGE.replace("__SOUND_ON__", soundOn ? "true" : "false").replace(
    "__INITIAL_STATE__",
    () => embedState(files.state),
  );
  return [
    "<!doctype html><html><head>",
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:;">`,
    `<style>${css}</style></head><body>${files.html}`,
    `<script>${CONSOLE_BRIDGE}\n${soundBridge}\n${js}</script></body></html>`,
  ].join("");
}

export function SandboxPreview({
  files,
  className,
  title,
  soundOn = false,
  onConsole,
  onRun,
  onStateChange,
}: SandboxPreviewProps) {
  const iframeRef = React.useRef<HTMLIFrameElement>(null);
  const onConsoleRef = React.useRef(onConsole);
  onConsoleRef.current = onConsole;
  const onRunRef = React.useRef(onRun);
  onRunRef.current = onRun;
  const onStateChangeRef = React.useRef(onStateChange);
  onStateChangeRef.current = onStateChange;

  // `state` is a dependency so a Time Machine restore that only changes state
  // rebuilds the document. Callers must not feed live iframe state back into
  // `files` (see StudioEditor), or every save would reload the iframe.
  const srcdoc = React.useMemo(
    () => buildSrcdoc(files, soundOn),
    [files.html, files.css, files.js, files.state, soundOn],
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
        | {
            type?: string;
            level?: ConsoleLevel;
            args?: unknown;
            dataUrl?: unknown;
            filename?: unknown;
            state?: unknown;
          }
        | undefined;
      if (!data) return;
      if (data.type === "kidlab-save") {
        handleKidlabSave(data.dataUrl, data.filename);
        return;
      }
      if (data.type === "kidlab-state") {
        const state = data.state;
        if (!state || typeof state !== "object" || Array.isArray(state)) return;
        try {
          if (JSON.stringify(state).length > MAX_SANDBOX_STATE_BYTES) return;
        } catch {
          return;
        }
        onStateChangeRef.current?.(state as Record<string, unknown>);
        return;
      }
      if (data.type !== "kidlab-console") return;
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
      allow="autoplay"
      srcDoc={srcdoc}
      className={cn("h-full w-full border-0 bg-white", className)}
    />
  );
}
