import * as React from "react";
import { HelpCircle, Lightbulb, Loader2, Sparkles } from "lucide-react";
import { ArtIcon, SectionArt } from "@/components/Art";
import {
  api,
  ApiError,
  type MentorMode,
  type MentorResponse,
  type ProjectFiles,
} from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Markdown } from "@/components/Markdown";
import { cn } from "@/lib/utils";

const CHIPS: { mode: MentorMode; label: string; icon: React.ReactNode }[] = [
  { mode: "explain", label: "Explain what this code does", icon: <HelpCircle className="size-5" /> },
  { mode: "debug", label: "Why didn't that work?", icon: <ArtIcon name="magnifier" className="size-7" /> },
  { mode: "hint", label: "Give me a small hint", icon: <Lightbulb className="size-5" /> },
  { mode: "challenge", label: "Challenge me to improve this", icon: <Sparkles className="size-5" /> },
];

interface MentorDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  profileId: string;
  files: ProjectFiles;
  consoleOutput: string;
}

export function MentorDrawer({
  open,
  onOpenChange,
  profileId,
  files,
  consoleOutput,
}: MentorDrawerProps) {
  const [loading, setLoading] = React.useState<MentorMode | null>(null);
  const [response, setResponse] = React.useState<MentorResponse | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  async function ask(mode: MentorMode) {
    setLoading(mode);
    setError(null);
    try {
      const result = await api.mentor({
        profileId,
        mode,
        code: files,
        consoleOutput: consoleOutput || undefined,
      });
      setResponse(result);
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) {
        setError(
          "You've used all of today's mentor help. That's okay — keep experimenting, and it resets tomorrow!",
        );
      } else {
        setError(
          err instanceof Error
            ? err.message
            : "The mentor is taking a nap. Try again in a moment.",
        );
      }
    } finally {
      setLoading(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="left-auto right-0 top-0 flex h-[100dvh] max-h-[100dvh] w-full max-w-md translate-x-0 translate-y-0 flex-col gap-0 rounded-none rounded-l-2xl p-0 sm:max-w-md">
        <div className="shrink-0 border-b border-border p-5 pr-16">
          <DialogTitle className="flex items-center gap-3">
            <SectionArt name="lightbulb" tone="bg-card ring-2 ring-accent-sunshine/50" />
            Ask Byte
          </DialogTitle>
          <DialogDescription>
            Stuck? Ask for a nudge, not the answer. Your code stays on this home computer.
          </DialogDescription>
        </div>

        <div className="scrollbar-thin flex-1 space-y-4 overflow-y-auto p-5">
          <div className="grid gap-2">
            {CHIPS.map((chip) => (
              <button
                key={chip.mode}
                type="button"
                onClick={() => void ask(chip.mode)}
                disabled={loading !== null}
                className={cn(
                  "focus-ring flex min-h-16 w-full items-center gap-3 rounded-2xl border-2 border-border bg-card px-4 py-3 text-left text-[17px] font-bold transition-colors",
                  "hover:border-accent-coral/50 hover:bg-accent-coral-soft disabled:opacity-60",
                )}
              >
                <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                  {loading === chip.mode ? (
                    <Loader2 className="size-6 animate-spin" />
                  ) : (
                    chip.icon
                  )}
                </span>
                {chip.label}
              </button>
            ))}
          </div>

          {error ? (
            <div className="rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm text-foreground">
              {error}
            </div>
          ) : null}

          {response ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge variant={response.provider === "llm" ? "default" : "accent"}>
                  {response.provider === "llm" ? "AI mentor" : "Local hints"}
                </Badge>
                <span className="text-xs font-semibold text-muted-foreground">
                  {response.usage.remaining} of {response.usage.limit} left today
                </span>
              </div>
              <div className="rounded-2xl border-2 border-border bg-card p-4 text-[17px]">
                <Markdown>{response.reply}</Markdown>
              </div>
            </div>
          ) : !loading && !error ? (
            <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              <Sparkles className="mx-auto mb-2 size-6 text-primary" />
              Pick a question above to get a helpful nudge.
            </div>
          ) : null}
        </div>

        <div className="shrink-0 border-t border-border p-4 text-xs text-muted-foreground">
          Mentor modes: explain, debug, hint, and challenge. Help is capped each day to keep
          learning hands-on.
        </div>
      </DialogContent>
    </Dialog>
  );
}
