import * as React from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Lightbulb,
  Loader2,
  MoreHorizontal,
  RefreshCw,
  Sparkles,
  Wand2,
  XCircle,
} from "lucide-react";
import {
  api,
  ApiError,
  type Challenge,
  type ChallengeCheckResponse,
  type ProjectFiles,
} from "@/lib/api";
import { useProfile } from "@/contexts/ProfileProvider";
import { useToast } from "@/components/ui/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Markdown } from "@/components/Markdown";
import { CodeEditor, type EditorFile } from "@/components/CodeEditor";
import { SandboxPreview, type ConsoleEntry } from "@/components/SandboxPreview";
import { EditorWorkspace, type WorkspacePane } from "@/components/EditorWorkspace";
import { RuleWorld } from "@/components/RuleWorld";
import { ChoicePuzzleView } from "@/components/ChoicePuzzle";
import { TurtlePuzzle } from "@/components/TurtlePuzzle";
import { BuilderPuzzle } from "@/components/BuilderPuzzle";
import { SequencePuzzle } from "@/components/SequencePuzzle";
import { HtmlBoxPuzzle } from "@/components/HtmlBoxPuzzle";
import { Mascot } from "@/components/Art";
import { getTemplate, type StarterTemplate } from "@/lib/templates";
import {
  CHALLENGE_MAKE_CTA,
  MAKE_FROM_STARTER,
  challengeMakeRoute,
} from "@/lib/flow";
import { ReadAloud } from "@/components/ReadAloud";
import { Breadcrumb } from "@/components/AppShell";
import { ErrorState, LoadingState } from "@/components/States";
import { tierBadgeTone, tierName } from "@/pages/Learn";
import { stripLeadingHeading } from "@/lib/utils";
import { cn } from "@/lib/utils";

const EMPTY_FILES: ProjectFiles = { html: "", css: "", js: "" };

export function ChallengeDetailPage() {
  const { slug = "" } = useParams();
  const navigate = useNavigate();
  const { profile } = useProfile();
  const { toast } = useToast();

  const [challenge, setChallenge] = React.useState<Challenge | null>(null);
  /** The lesson this mission continues, if any (reverse of lesson.challengeSlugs). */
  const [fromLesson, setFromLesson] = React.useState<{ slug: string; title: string } | null>(null);
  /** When this challenge is a road gate: which lesson and which step. */
  const [gating, setGating] = React.useState<{
    lessonSlug: string;
    lessonTitle: string;
    position: number;
    step: number;
    total: number;
  } | null>(null);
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
  const [creatingProject, setCreatingProject] = React.useState(false);
  const [creatingMake, setCreatingMake] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [data, lessons, road] = await Promise.all([
        api.getChallenge(slug),
        api.listLessons().catch(() => []),
        api.getRoad().catch(() => null),
      ]);
      setChallenge(data);
      const owner = lessons.find((lesson) => (lesson.challengeSlugs ?? []).includes(data.slug));
      setFromLesson(owner ? { slug: owner.slug, title: owner.title } : null);
      const gateOwner = road?.chapters
        .flatMap((chapter) => chapter.lessons)
        .find((lesson) => lesson.requiredChallengeSlugs.includes(data.slug));
      setGating(
        gateOwner
          ? {
              lessonSlug: gateOwner.slug,
              lessonTitle: gateOwner.title,
              position: gateOwner.position,
              step: gateOwner.requiredChallengeSlugs.indexOf(data.slug) + 1,
              total: gateOwner.requiredChallengeSlugs.length,
            }
          : null,
      );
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

  React.useEffect(() => {
    const timer = window.setTimeout(() => setPreviewFiles(files), 600);
    return () => window.clearTimeout(timer);
  }, [files]);

  function updateFile(file: EditorFile, value: string) {
    setFiles((prev) => ({ ...prev, [file]: value }));
  }

  /** Shared success/failure handling for code challenges and both puzzle kinds. */
  const applyResult = React.useCallback(
    (response: ChallengeCheckResponse | null) => {
      if (!response) {
        setResult(null);
        setEarnedHint(null);
        return;
      }
      setResult(response);
      if (response.earnedHint) setEarnedHint(response.earnedHint);
      if (response.passed && !passed) {
        setPassed(true);
        toast({
          title: "Challenge complete! 🎉",
          description: "Brilliant work. Try another one?",
          variant: "success",
        });
      } else if (!response.passed) {
        toast({
          title: "Not quite yet",
          description: "Read the results, change one thing, and check again.",
          variant: "warning",
        });
      }
    },
    [passed, slug, toast],
  );

  async function check() {
    if (!challenge) return;
    // Puzzle components own their selection/order state and grade themselves.
    if (challenge.kind !== "code") {
      setCheckSignal((value) => value + 1);
      return;
    }
    setChecking(true);
    try {
      applyResult(await api.checkChallenge(challenge.slug, files));
    } catch (err) {
      const message =
        err instanceof ApiError && err.status === 429
          ? "You've used today's checks. Keep experimenting and try later."
          : err instanceof Error
            ? err.message
            : "Could not check your code.";
      toast({ title: "Check failed", description: message, variant: "error" });
    } finally {
      setChecking(false);
    }
  }

  /**
   * Play → Make. The project starts from the code the learner just fixed (their
   * working copy of the challenge starter), and remembers the mission it came from
   * so Studio can link back. Never created without this click.
   */
  async function keepBuilding() {
    if (!challenge) return;
    if (!profile) {
      toast({
        title: "Pick a profile first",
        description: "Choose who is learning, then come back to your project.",
        variant: "warning",
      });
      navigate("/");
      return;
    }
    setCreatingProject(true);
    try {
      const project = await api.createProject({
        profileId: profile.id,
        title: challenge.title,
        template: `challenge:${challenge.slug}`,
        files,
        sourceKind: "challenge",
        sourceSlug: challenge.slug,
      });
      navigate(`/studio/${project.id}`);
    } catch (err) {
      toast({
        title: "Couldn't open your project",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "error",
      });
      setCreatingProject(false);
    }
  }

  /**
   * Play → Make for a puzzle kind: open the sandbox that speaks this mission's
   * vocabulary (turtle, sequence, rule, page), with the mission as provenance.
   */
  async function makeYourOwn(template: StarterTemplate) {
    if (!challenge) return;
    if (!profile) {
      toast({
        title: "Pick a profile first",
        description: "Choose who is learning, then come back to make something.",
        variant: "warning",
      });
      navigate("/");
      return;
    }
    setCreatingMake(true);
    try {
      const project = await api.createProject({
        profileId: profile.id,
        title: template.title,
        template: template.id,
        files: template.files,
        sourceKind: "challenge",
        sourceSlug: challenge.slug,
      });
      navigate(`/studio/${project.id}`);
    } catch (err) {
      toast({
        title: "Couldn't open the sandbox",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "error",
      });
      setCreatingMake(false);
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
  const makeRoute = challengeMakeRoute(challenge.slug, challenge.kind);
  const makeTemplate =
    makeRoute && makeRoute !== MAKE_FROM_STARTER ? getTemplate(makeRoute) : undefined;
  const makeCta = CHALLENGE_MAKE_CTA[challenge.kind];

  const isPuzzle =
    challenge.kind === "ruleworld" ||
    challenge.kind === "choice" ||
    challenge.kind === "turtle" ||
    challenge.kind === "builder" ||
    challenge.kind === "sequence" ||
    challenge.kind === "htmllab";

  return (
    <div className="flex min-h-[70vh] flex-col pb-40 md:pb-0">
      <Breadcrumb items={[{ label: "Play", to: "/challenges" }, { label: challenge.title }]} />

      {gating ? (
        <Link
          to={`/learn/${gating.lessonSlug}`}
          className="focus-ring mb-3 flex min-h-12 flex-wrap items-center gap-2 rounded-2xl border-2 border-accent-coral/40 bg-accent-coral-soft px-4 py-2 text-sm font-bold text-[hsl(var(--primary-strong))] hover:border-accent-coral"
        >
          <BookOpen className="size-4" />
          Step {gating.step} of lesson {gating.position} · {gating.lessonTitle}
          <span className="ml-auto inline-flex items-center gap-1">
            Back to lesson
            <ChevronRight className="size-4" />
          </span>
        </Link>
      ) : null}

      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={tierBadgeTone(challenge.tier)}>{tierName(challenge.tier)}</Badge>
            {passed ? (
              <Badge variant="success">
                <CheckCircle2 className="size-4" />
                Passed
              </Badge>
            ) : null}
          </div>
          <h1 className="mt-2 text-balance text-3xl font-extrabold tracking-tight sm:text-4xl">
            {challenge.title}
          </h1>
          {fromLesson ? (
            <Link
              to={`/learn/${fromLesson.slug}`}
              className="focus-ring mt-2 inline-flex min-h-12 items-center gap-1.5 text-sm font-bold text-primary hover:underline"
            >
              <BookOpen className="size-4" />
              From lesson: {fromLesson.title}
            </Link>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <details className={cn("relative", isPuzzle && "hidden")}>
            <summary
              className="focus-ring flex size-12 cursor-pointer list-none items-center justify-center rounded-xl border-2 border-border bg-card text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden"
              aria-label="More challenge actions"
            >
              <MoreHorizontal className="size-5" />
            </summary>
            <div className="absolute right-0 z-20 mt-1 w-52 rounded-2xl border border-border bg-card p-2 shadow-e3">
              <button
                type="button"
                onClick={() => void load()}
                className="focus-ring flex min-h-12 w-full items-center gap-2 rounded-xl px-3 text-left text-sm font-bold hover:bg-secondary"
              >
                <RefreshCw className="size-4" />
                Reset code
              </button>
            </div>
          </details>
          <Button
            className="hidden md:inline-flex"
            size="lg"
            onClick={() => void check()}
            disabled={checking}
          >
            {checking ? <Loader2 className="size-5 animate-spin" /> : <CheckCircle2 className="size-5" />}
            {isPuzzle ? "Check answer" : "Check my code"}
          </Button>
        </div>
      </div>

      {passed ? (
        <div className="mb-5 flex animate-pop flex-wrap items-center gap-4 rounded-3xl border-2 border-success/40 bg-success-soft p-4 sm:p-5">
          <Mascot mood="happy" className="size-20" />
          <div className="min-w-0">
            <p className="text-xl font-extrabold text-success">You did it!</p>
            <p className="text-[15px] text-muted-foreground">
              Every check passed. Try another challenge, or make this one your own in the Studio.
            </p>
          </div>
          <div className="ml-auto flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link to="/challenges">
                Try another
                <ChevronRight className="size-5" />
              </Link>
            </Button>
            {challenge.kind === "code" ? (
              <Button onClick={() => void keepBuilding()} disabled={creatingProject}>
                {creatingProject ? <Loader2 className="size-5 animate-spin" /> : <Wand2 className="size-5" />}
                Keep building
              </Button>
            ) : makeTemplate ? (
              <Button onClick={() => void makeYourOwn(makeTemplate)} disabled={creatingMake}>
                {creatingMake ? <Loader2 className="size-5 animate-spin" /> : <Wand2 className="size-5" />}
                {makeCta}
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
        <aside className="order-2 space-y-4 lg:order-1">
          <div className="rounded-3xl border-[3px] border-border bg-card p-5 shadow-[0_6px_0_hsl(var(--secondary))]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold uppercase tracking-widest text-muted-foreground">
                Your mission
              </h2>
              <ReadAloud compact text={`${challenge.title}. ${challenge.summary}`} label="Read the mission" />
            </div>
            <div className="mt-3 max-h-64 overflow-y-auto pr-1 lg:max-h-none">
              <Markdown>{stripLeadingHeading(challenge.instructionsMd)}</Markdown>
            </div>
          </div>

          {/* Before a pass this is the only Make invitation; after a pass the
              banner owns it, so the two never compete. */}
          {makeTemplate && !passed ? (
            <div className="rounded-3xl border-2 border-border bg-card p-4">
              <p className="text-sm font-extrabold uppercase tracking-widest text-muted-foreground">
                Then make your own
              </p>
              <p className="mt-1 text-[16px] font-bold">
                <span aria-hidden className="mr-1">
                  {makeTemplate.emoji}
                </span>
                {makeTemplate.title}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">{makeTemplate.description}</p>
              <button
                type="button"
                onClick={() => void makeYourOwn(makeTemplate)}
                disabled={creatingMake}
                className="focus-ring mt-2 inline-flex min-h-11 items-center text-sm font-bold text-primary hover:underline disabled:opacity-60"
              >
                {makeCta} →
              </button>
            </div>
          ) : null}

          {result ? (
            <div className="rounded-3xl border-[3px] border-border bg-card p-5">
              <h2 className="text-sm font-extrabold uppercase tracking-widest text-muted-foreground">
                Check results
              </h2>
              <ul className="mt-3 space-y-3">
                {result.results.map((item) => (
                  <li key={item.id} className="flex items-start gap-2 text-[16px]">
                    {item.passed ? (
                      <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" />
                    ) : isPuzzle ? (
                      <XCircle className="mt-0.5 size-5 shrink-0 text-warning" />
                    ) : (
                      <XCircle className="mt-0.5 size-5 shrink-0 text-destructive" />
                    )}
                    <div className="min-w-0">
                      <p
                        className={cn(
                          "font-bold",
                          item.passed ? "text-foreground" : isPuzzle ? "text-warning" : "text-destructive",
                        )}
                      >
                        {item.label}
                      </p>
                      {item.detail ? (
                        <p className="text-sm text-muted-foreground">{item.detail}</p>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {earnedHint ? (
            <div className="rounded-3xl border-2 border-warning-fill/50 bg-accent-sunshine-soft p-5">
              <div className="flex items-center gap-2 text-sm font-extrabold text-warning">
                <Sparkles className="size-4" />
                Earned hint
              </div>
              <p className="mt-1 text-[16px] text-foreground">{earnedHint}</p>
            </div>
          ) : null}

          {hints.length > 0 ? (
            <div className="rounded-3xl border-[3px] border-border bg-card p-5">
              <h2 className="text-sm font-extrabold uppercase tracking-widest text-muted-foreground">
                Clues
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                One gentle clue at a time. Nothing is locked.
              </p>
              <div className="mt-3 min-h-[3.5rem] space-y-2">
                {revealed === 0 ? (
                  <p className="rounded-2xl bg-muted p-3 text-sm text-muted-foreground">
                    Stuck? Tap the clue button below.
                  </p>
                ) : (
                  hints.slice(0, revealed).map((hint, index) => (
                    <p key={index} className="rounded-2xl bg-accent-sunshine-soft p-3 text-[15px]">
                      <span className="mr-1 font-extrabold text-warning">{index + 1}.</span>
                      {hint}
                    </p>
                  ))
                )}
              </div>
              <Button
                variant="outline"
                className="mt-3 w-full"
                onClick={() => setRevealed((value) => Math.min(value + 1, hints.length))}
                disabled={!canReveal}
              >
                <Lightbulb className="size-5" />
                {canReveal
                  ? revealed === 0
                    ? "Need a clue (1 of " + hints.length + ")"
                    : "Need another clue (" + (revealed + 1) + " of " + hints.length + ")"
                  : "All clues shown"}
              </Button>
            </div>
          ) : null}
        </aside>

        <div className="order-1 min-h-[60vh] min-w-0 lg:order-2">
          {isPuzzle ? (
            <div
              key={challenge.slug}
              className="min-h-[360px] rounded-3xl border-2 border-border bg-background p-3 sm:p-4 lg:h-[68vh]"
            >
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
              {challenge.kind === "turtle" && challenge.puzzle?.kind === "turtle" ? (
                <TurtlePuzzle
                  slug={challenge.slug}
                  puzzle={challenge.puzzle}
                  checkSignal={checkSignal}
                  onResult={applyResult}
                />
              ) : null}
              {challenge.kind === "builder" && challenge.puzzle?.kind === "builder" ? (
                <BuilderPuzzle
                  slug={challenge.slug}
                  puzzle={challenge.puzzle}
                  checkSignal={checkSignal}
                  onResult={applyResult}
                />
              ) : null}
              {challenge.kind === "sequence" && challenge.puzzle?.kind === "sequence" ? (
                <SequencePuzzle
                  slug={challenge.slug}
                  puzzle={challenge.puzzle}
                  checkSignal={checkSignal}
                  onResult={applyResult}
                />
              ) : null}
              {challenge.kind === "htmllab" && challenge.puzzle?.kind === "htmllab" ? (
                <HtmlBoxPuzzle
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

      <div className="fixed inset-x-0 bottom-[62px] z-30 border-t border-border bg-card/95 p-3 backdrop-blur md:hidden">
        <Button className="w-full" size="lg" onClick={() => void check()} disabled={checking}>
          {checking ? <Loader2 className="size-5 animate-spin" /> : <CheckCircle2 className="size-5" />}
          {isPuzzle ? "Check answer" : "Check my code"}
        </Button>
      </div>
    </div>
  );
}
