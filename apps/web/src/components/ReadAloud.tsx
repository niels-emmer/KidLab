import * as React from "react";
import { Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Read-aloud is an accessibility feature, independent of the optional sound
 * setting. It uses the browser's built-in speech synthesis, so no request
 * leaves the device.
 */
export function ReadAloud({
  text,
  label = "Read aloud",
  className,
  compact = false,
}: {
  text: string;
  label?: string;
  className?: string;
  compact?: boolean;
}) {
  const [speaking, setSpeaking] = React.useState(false);
  const supported =
    typeof window !== "undefined" && "speechSynthesis" in window;

  React.useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  if (!supported) return null;

  function toggle() {
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = 0.95;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={speaking}
      className={cn(
        "focus-ring inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border-2 border-border bg-card px-4 text-sm font-bold text-muted-foreground transition-colors hover:border-accent-sky/60 hover:bg-accent-sky-soft hover:text-foreground",
        compact && "size-12 shrink-0 px-0",
        className,
      )}
    >
      {speaking ? <VolumeX className="size-5" /> : <Volume2 className="size-5" />}
      {compact ? (
        <span className="sr-only">{speaking ? "Stop reading" : label}</span>
      ) : (
        <span>{speaking ? "Stop reading" : label}</span>
      )}
    </button>
  );
}
