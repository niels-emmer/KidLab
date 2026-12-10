import * as React from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  PartyPopper,
  RefreshCw,
  Sparkles,
  XCircle,
} from "lucide-react";
import {
  api,
  ApiError,
  type Challenge,
  type ChallengeCheckResponse,
  type ProjectFiles,
} from "@/lib/api";
import { markChallengeCompleted } from "@/lib/storage";
import { useToast } from "@/components/ui/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Markdown } from "@/components/Markdown";
import { CodeEditor, type EditorFile } from "@/components/CodeEditor";
import { SandboxPreview, type ConsoleEntry } from "@/components/SandboxPreview";
import { EditorWorkspace, type WorkspacePane } from "@/components/EditorWorkspace";
import { RuleWorld } from "@/components/RuleWorld";
import { ChoicePuzzleView } from "@/components/ChoicePuzzle";
import { ErrorState, LoadingState } from "@/components/States";
import { tierBadgeTone, tierName } from "@/pages/Learn";
import { cn } from "@/lib/utils";

const EMPTY_FILES: ProjectFiles = { html: "", css: "", js: "" };

export function ChallengeDetailPage() {
  const { slug = "" } = useParams();
  const { toast } = useToast();

  const [challenge, setChallenge] = React.useState<Challenge | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [files, setFiles] = React.useState<ProjectFiles>(EMPTY_FILES);
  const [active, setActive] = React.useState<EditorFile>("html");
  const [pane, setPane] = React.useState<WorkspacePane>("code");
  const [consoleLines, setConsoleLines] = React.useState<ConsoleEntry[]>([]);
  const [previewFiles, setPreviewFiles] = React.useState<ProjectFiles>(EMPTY_FILES);

  const [checking, setChecking] = React.useState(false);
  const [result, setResult] = React.useState<ChallengeCheckResponse | null>(null);
  const [passed, setPassed] = React.useState(false);
  const [revealed, setRevealed] = React.useState(0);
  const [earnedHint, setEarnedHint] = React.useState<string | null>(null);
  /** Bumped to ask an embedded puzzle component to run its own check. */
  const [checkSignal, setCheckSignal] = React.useState(0);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getChallenge(slug);
      setChallenge(data);
      setFiles(data.starterFiles);
      setPreviewFiles(data.starterFiles);
      setActive("html");
      setConsoleLines([]);
      setResult(null);
      setPassed(false);
      setRevealed(0);
      setEarnedHint(null);
      setCheckSignal(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load this challenge.");
    } finally {
      setLoading(false);
    }
  }, [slug]);

  React.useEffect(() => {
    void load();
  }, [load]);

  // Debounce preview rebuilds so typing does not reload the iframe on every keystroke.
  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setPreviewFiles(files);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [files]);

  function updateFile(file: EditorFile, value: string) {
    setFiles((prev) => ({ ...prev, [file]: value }));
  }

  /** Shared success/failure handling for every challenge kind. */
  const applyResult = React.useCallback(
    (response: ChallengeCheckResponse | null) => {
      // A puzzle component clears the panel when the learner changes their answer.
      if (!response) {
        setResult(null);
        setEarnedHint(null);
        return;
      }
      setResult(response);
      if (response.earnedHint) setEarnedHint(response.earnedHint);
      if (response.passed && !passed) {
        setPassed(true);
        markChallengeCompleted(slug);
        toast({
          title: "Challenge complete! 🎉",
          description: "Brilliant work. Try another one?",
          variant: "success",
        });
      } else if (!response.passed) {
        toast({ title: "Not quite yet", description: "Check the results and try again.", variant: "warning" });
      }
    },
    [passed, slug, toast],
  );

  async function check() {
    if (!challenge) return;
    // Puzzle challenges grade themselves (they own the selection state).
    if (challenge.kind === "ruleworld" || challenge.kind === "choice") {
      setCheckSignal((n) => n + 1);
      return;
    }
    setChecking(true);
    try {
      const response = await api.checkChallenge(challenge.slug, files);
      applyResult(response);
    } catch (err) {
      const message =
        err instanceof ApiError && err.status === 429
          ? "You've used today's AI checks. Keep experimenting and try later."
          : err instanceof Error
            ? err.message
            : "Could not check your code.";
      toast({ title: "Check failed", description: message, variant: "error" });
    } finally {
      setChecking(false);
    }
  }

  if (loading) return <LoadingState label="Loading challenge…" />;
  if (error)
    return (
      <div className="mx-auto max-w-3xl">
        <ErrorState message={error} onRetry={() => void load()} />
      </div>
    );
  if (!challenge) return null;

  const hints = challenge.hints ?? [];
  const canReveal = revealed < hints.length;
  const isPuzzle = challenge.kind === "ruleworld" || challenge.kind === "choice";

  return (
    <div className="flex min-h-[70vh] flex-col">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link
            to="/challenges"
            className="focus-ring inline-flex items-center gap-1.5 rounded-md text-sm font-semibold text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
            All challenges
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">{challenge.title}</h1>
            <Badge variant={tierBadgeTone(challenge.tier)}>{tierName(challenge.tier)}</Badge>
            {passed ? (
              <Badge variant="success">
                <CheckCircle2 className="size-3.5" />
                Complete
              </Badge>
            ) : null}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {!isPuzzle ? (
            <Button variant="outline" onClick={() => void load()}>
              <RefreshCw className="size-4" />
              Reset code
            </Button>
          ) : null}
          <Button onClick={() => void check()} disabled={checking}>
            {checking ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
            Check
          </Button>
        </div>
      </div>

      {passed ? (
        <div className="mb-4 flex items-center gap-3 rounded-2xl border border-success/40 bg-success/10 p-4 animate-pop">
          <span className="text-3xl">🎉</span>
          <div>
            <p className="font-bold text-success">You did it!</p>
            <p className="text-sm text-muted-foreground">
              Challenge complete. Try a harder one, or make this your own in the Studio.
            </p>
          </div>
          <PartyPopper className="ml-auto size-6 text-success" aria-hidden />
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
        <aside className="space-y-4">
          <div className="rounded-xl border border-border bg-card p-4">
            <h2 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">
              Your mission
            </h2>
            <div className="mt-2 max-h-56 overflow-y-auto pr-1 lg:max-h-none">
              <Markdown>{challenge.instructionsMd}</Markdown>
            </div>
          </div>

          {result ? (
            <div className="rounded-xl border border-border bg-card p-4">
              <h2 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">
                Check results
              </h2>
              <ul className="mt-3 space-y-2">
                {result.results.map((item) => (
                  <li key={item.id} className="flex items-start gap-2 text-sm">
                    {item.passed ? (
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                    ) : (
                      <XCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
                    )}
                    <div className="min-w-0">
                      <p className={cn("font-semibold", item.passed ? "text-foreground" : "text-destructive")}>
                        {item.label}
                      </p>
                      {item.detail ? (
                        <p className="text-xs text-muted-foreground">{item.detail}</p>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {earnedHint ? (
            <div className="rounded-xl border border-warning/40 bg-warning/10 p-4">
              <div className="flex items-center gap-2 text-sm font-bold text-warning-foreground dark:text-warning">
                <Sparkles className="size-4" />
                Earned hint
              </div>
              <p className="mt-1 text-sm text-foreground">{earnedHint}</p>
            </div>
          ) : null}

          {hints.length > 0 ? (
            <div className="rounded-xl border border-border bg-card p-4">
              <h2 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">
                Hints
              </h2>
              {revealed === 0 ? (
                <p className="mt-1 text-sm text-muted-foreground">
                  Stuck? Reveal one gentle hint at a time.
                </p>
              ) : (
                <ol className="mt-2 space-y-2">
                  {hints.slice(0, revealed).map((hint, index) => (
                    <li key={index} className="rounded-lg bg-muted p-3 text-sm">
                      <span className="mr-1 font-bold text-primary">{index + 1}.</span>
                      {hint}
                    </li>
                  ))}
                </ol>
              )}
              <Button
                variant="outline"
                className="mt-3 w-full"
                onClick={() => setRevealed((value) => Math.min(value + 1, hints.length))}
                disabled={!canReveal}
              >
                {canReveal
                  ? revealed === 0
                    ? "Reveal a hint"
                    : `Reveal hint ${revealed + 1} of ${hints.length}`
                  : "All hints revealed"}
              </Button>
            </div>
          ) : null}
        </aside>

        <div className="min-h-[60vh] min-w-0">
          {isPuzzle ? (
            <div className="h-[68vh] rounded-xl border border-border bg-background p-3">
              {challenge.kind === "ruleworld" && challenge.puzzle?.kind === "ruleworld" ? (
                <RuleWorld
                  slug={challenge.slug}
                  puzzle={challenge.puzzle}
                  checkSignal={checkSignal}
                  onResult={applyResult}
                />
              ) : null}
              {challenge.kind === "choice" && challenge.puzzle?.kind === "choice" ? (
                <ChoicePuzzleView
                  slug={challenge.slug}
                  puzzle={challenge.puzzle}
                  checkSignal={checkSignal}
                  onResult={applyResult}
                />
              ) : null}
            </div>
          ) : (
            <EditorWorkspace
              pane={pane}
              onPaneChange={setPane}
              consoleEntries={consoleLines}
              onClearConsole={() => setConsoleLines([])}
              editor={
                <CodeEditor files={files} active={active} onActiveChange={setActive} onChange={updateFile} />
              }
              preview={
                <SandboxPreview
                  files={previewFiles}
                  title="Challenge preview"
                  onRun={() => setConsoleLines([])}
                  onConsole={(entry) => setConsoleLines((prev) => [...prev.slice(-199), entry])}
                />
              }
              className="h-[68vh]"
            />
          )}
        </div>
      </div>
    </div>
  );
}
