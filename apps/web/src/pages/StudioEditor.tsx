import * as React from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Check,
  Clock,
  Code2,
  History,
  Loader2,
  MoreHorizontal,
  Save,
  Sparkles,
  Blocks,
  Wand2,
} from "lucide-react";
import {
  api,
  type Project,
  type ProjectFiles,
  type Version,
} from "@/lib/api";
import { tierLabel, useProfile } from "@/contexts/ProfileProvider";
import { useToast } from "@/components/ui/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CodeEditor, type EditorFile } from "@/components/CodeEditor";
import { SandboxPreview, type ConsoleEntry } from "@/components/SandboxPreview";
import { EditorWorkspace, type WorkspacePane } from "@/components/EditorWorkspace";
import { TemplateBuilder } from "@/components/TemplateBuilder";
import { AgentWorkflow } from "@/components/AgentWorkflow";
import { MentorDrawer } from "@/components/MentorDrawer";
import { ErrorState, LoadingState } from "@/components/States";
import { formatDateTime, cn } from "@/lib/utils";
import { useSoundEnabled } from "@/lib/storage";

type EditorMode = "builder" | "explorer" | "agent";

const MODES: { value: EditorMode; label: string; icon: React.ReactNode }[] = [
  { value: "builder", label: "Builder", icon: <Code2 className="size-4" /> },
  { value: "explorer", label: "Explorer", icon: <Blocks className="size-4" /> },
  { value: "agent", label: "Agent", icon: <Wand2 className="size-4" /> },
];

type SaveState = "idle" | "saving" | "saved" | "error";

function snapshot(title: string, files: ProjectFiles): string {
  return JSON.stringify({ title, files });
}

export function StudioEditorPage() {
  const { projectId = "" } = useParams();
  const { profile } = useProfile();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [project, setProject] = React.useState<Project | null>(null);
  /**
   * Where this project came from. `title` stays null until the lesson/challenge
   * lookup confirms the target still exists: a deleted lesson must never become a
   * dead "From lesson" link, so the slug is shown as plain text instead.
   */
  const [origin, setOrigin] = React.useState<{
    kind: "lesson" | "challenge";
    slug: string;
    title: string | null;
    /** The suggested next step once this project's mission/lesson is done. */
    next?: { label: string; to: string };
  } | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [title, setTitle] = React.useState("");
  const [files, setFiles] = React.useState<ProjectFiles>({ html: "", css: "", js: "" });
  const [saveState, setSaveState] = React.useState<SaveState>("idle");

  const [mode, setMode] = React.useState<EditorMode>("builder");
  const modeInitialised = React.useRef(false);
  const [activeFile, setActiveFile] = React.useState<EditorFile>("html");
  const [pane, setPane] = React.useState<WorkspacePane>("code");
  const [consoleLines, setConsoleLines] = React.useState<ConsoleEntry[]>([]);
  const [previewFiles, setPreviewFiles] = React.useState<ProjectFiles>({
    html: "",
    css: "",
    js: "",
  });
  const soundOn = useSoundEnabled();

  const [mentorOpen, setMentorOpen] = React.useState(false);
  const [versionOpen, setVersionOpen] = React.useState(false);
  const [versionLabel, setVersionLabel] = React.useState("");
  const [timeMachineOpen, setTimeMachineOpen] = React.useState(false);
  const [versions, setVersions] = React.useState<Version[]>([]);
  const [versionsLoading, setVersionsLoading] = React.useState(false);
  const [restoringId, setRestoringId] = React.useState<string | null>(null);
  const [confirmRestoreId, setConfirmRestoreId] = React.useState<string | null>(null);

  const savedRef = React.useRef<string>("");

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getProject(projectId);
      setProject(data);
      setTitle(data.title);
      setFiles(data.files);
      setPreviewFiles(data.files);
      savedRef.current = snapshot(data.title, data.files);
      setSaveState("saved");

      // Provenance: show the slug immediately, link to it only once it resolves.
      if (data.sourceKind !== "template" && data.sourceSlug) {
        const kind = data.sourceKind;
        const originSlug = data.sourceSlug;
        setOrigin({ kind, slug: originSlug, title: null });
        // `listLessons` returns full bodies (there is no summary endpoint); one
        // request per opened project is acceptable, and the link renders as plain
        // text until it resolves anyway.
        const lookup = kind === "challenge" ? api.listChallenges() : api.listLessons();
        void lookup
          .then(async (rows) => {
            const match = rows.find((row) => row.slug === originSlug);
            if (!match) {
              setOrigin({ kind, slug: originSlug, title: null });
              return;
            }
            // "What's next": a lesson project points at the lesson's primary mission.
            let next: { label: string; to: string } | undefined;
            if (kind === "lesson") {
              const lesson = match as { challengeSlugs?: string[] };
              const missionSlug = lesson.challengeSlugs?.[0];
              if (missionSlug) {
                const missions = await api.listChallenges().catch(() => []);
                const mission = missions.find((row) => row.slug === missionSlug);
                next = {
                  label: mission ? `Play “${mission.title}”` : "Play the mission",
                  to: `/challenges/${missionSlug}`,
                };
              }
            }
            setOrigin({ kind, slug: originSlug, title: match.title, next });
          })
          .catch(() => setOrigin({ kind, slug: originSlug, title: null }));
      } else {
        setOrigin(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load this project.");
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  React.useEffect(() => {
    void load();
  }, [load]);

  // The tier picks the default editor mode. The child can still switch freely.
  React.useEffect(() => {
    if (!profile || modeInitialised.current) return;
    modeInitialised.current = true;
    setMode(profile.tier === "explorer" ? "explorer" : "builder");
  }, [profile]);

  // Auto-save after 800ms of inactivity.
  React.useEffect(() => {
    if (!project) return;
    const current = snapshot(title, files);
    if (current === savedRef.current) return;
    const timer = window.setTimeout(async () => {
      setSaveState("saving");
      try {
        await api.updateProject(project.id, { title, files });
        savedRef.current = current;
        setSaveState("saved");
      } catch {
        setSaveState("error");
      }
    }, 800);
    return () => window.clearTimeout(timer);
  }, [title, files, project]);

  // Debounce the preview so typing doesn't reload the iframe constantly. State is
  // deliberately NOT a dependency: a sandbox saving its model must not rebuild
  // the document (that would wipe the child's live work). A Time Machine restore
  // sets previewFiles explicitly, so a state-only restore still reloads.
  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setPreviewFiles(files);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [files.html, files.css, files.js]);

  // Throttle sandbox state messages into `files.state`; the normal autosave then
  // persists them. One trailing timer keeps a fast clicker from re-rendering the
  // whole editor on every message.
  const stateSyncTimer = React.useRef<number | null>(null);
  React.useEffect(
    () => () => {
      if (stateSyncTimer.current !== null) window.clearTimeout(stateSyncTimer.current);
    },
    [],
  );
  function handleStateChange(state: Record<string, unknown>) {
    if (stateSyncTimer.current !== null) window.clearTimeout(stateSyncTimer.current);
    stateSyncTimer.current = window.setTimeout(() => {
      stateSyncTimer.current = null;
      setFiles((prev) => ({ ...prev, state }));
    }, 300);
  }

  function updateFile(file: EditorFile, value: string) {
    setFiles((prev) => ({ ...prev, [file]: value }));
  }

  function replaceFiles(next: ProjectFiles) {
    // Regeneration (Explorer knobs, agent diffs) replaces the code but must keep
    // the child's sandbox model; only an explicit state in `next` wins.
    setFiles((prev) => (next.state !== undefined ? next : { ...next, state: prev.state }));
  }

  // Called by the Explorer panel before its first regeneration, so the current
  // project is restorable from the Time Machine (never destroy silently).
  async function saveSafetyVersion() {
    if (!project) return;
    await api.createVersion(project.id, "Before make-it-your-own");
  }

  async function refreshVersions() {
    if (!project) return;
    setVersionsLoading(true);
    try {
      setVersions(await api.listVersions(project.id));
    } catch (err) {
      toast({
        title: "Couldn't load versions",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "error",
      });
    } finally {
      setVersionsLoading(false);
    }
  }

  async function saveVersion() {
    if (!project) return;
    try {
      await api.createVersion(project.id, versionLabel.trim() || undefined);
      toast({ title: "Version saved", description: "You can restore it any time.", variant: "success" });
      setVersionOpen(false);
      setVersionLabel("");
      if (timeMachineOpen) void refreshVersions();
    } catch (err) {
      toast({
        title: "Couldn't save the version",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "error",
      });
    }
  }

  async function restoreVersion(version: Version) {
    if (!project) return;
    setRestoringId(version.id);
    try {
      const restored = await api.restoreVersion(project.id, version.id);
      setProject(restored);
      setTitle(restored.title);
      setFiles(restored.files);
      setPreviewFiles(restored.files);
      savedRef.current = snapshot(restored.title, restored.files);
      setSaveState("saved");
      setConfirmRestoreId(null);
      setTimeMachineOpen(false);
      toast({
        title: "Version restored",
        description: "A safety version of your previous code was kept.",
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Couldn't restore",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "error",
      });
    } finally {
      setRestoringId(null);
    }
  }

  if (loading) return <LoadingState label="Opening your project…" className="py-24" />;

  if (error || !project || !profile) {
    return (
      <div className="mx-auto max-w-2xl p-6">
        <ErrorState
          title="Couldn't open this project"
          message={error ?? "The project may have been deleted."}
          onRetry={() => void load()}
        />
        <div className="mt-4 flex justify-center">
          <Button variant="outline" onClick={() => navigate("/studio")}>
            <ArrowLeft className="size-4" />
            Back to Studio
          </Button>
        </div>
      </div>
    );
  }

  const consoleOutput = consoleLines
    .map((line) => `[${line.level}] ${line.text}`)
    .join("\n");

  const editor =
    mode === "builder" ? (
      <CodeEditor
        files={files}
        active={activeFile}
        onActiveChange={setActiveFile}
        onChange={updateFile}
      />
    ) : mode === "explorer" ? (
      <TemplateBuilder
        templateId={project.template}
        files={files}
        onChange={replaceFiles}
        onBeforeGenerate={saveSafetyVersion}
      />
    ) : (
      <AgentWorkflow
        profileId={profile.id}
        projectId={project.id}
        files={files}
        consoleOutput={consoleOutput}
        onApply={replaceFiles}
      />
    );

  return (
    <div className="flex h-[100dvh] flex-col bg-background">
      <h1 className="sr-only">Studio editor: {title || "Your project"}</h1>
      <header className="border-b border-border bg-background px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/studio"
            aria-label="Back to Studio"
            className="focus-ring flex size-12 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <ArrowLeft className="size-5" />
          </Link>

          <Input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            aria-label="Project title"
            className="h-12 min-w-0 flex-1 basis-40 border-2 bg-card text-lg font-extrabold sm:max-w-xs"
          />

          <div className="ml-auto flex items-center gap-2">
            <span
              aria-live="polite"
              className={cn(
                "hidden items-center gap-1.5 text-sm font-bold sm:flex",
                saveState === "error" ? "text-destructive" : "text-muted-foreground",
              )}
            >
              {saveState === "saving" ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Saving…
                </>
              ) : saveState === "error" ? (
                <>
                  <AlertTriangle className="size-4" />
                  Not saved
                </>
              ) : (
                <>
                  <Check className="size-4 text-success" />
                  Saved
                </>
              )}
            </span>

            <details className="relative">
              <summary
                className="focus-ring flex size-12 cursor-pointer list-none items-center justify-center rounded-xl border-2 border-border bg-card text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden"
                aria-label="More project actions"
              >
                <MoreHorizontal className="size-5" />
              </summary>
              <div className="absolute right-0 z-30 mt-1 w-56 rounded-2xl border border-border bg-card p-2 shadow-e3">
                <button
                  type="button"
                  onClick={() => {
                    setVersionOpen(true);
                    (document.activeElement as HTMLElement | null)
                      ?.closest("details")
                      ?.removeAttribute("open");
                  }}
                  className="focus-ring flex min-h-12 w-full items-center gap-2 rounded-xl px-3 text-left text-sm font-bold hover:bg-secondary"
                >
                  <Save className="size-4" />
                  Save version
                </button>
              </div>
            </details>

            <button
              type="button"
              onClick={() => {
                setTimeMachineOpen(true);
                void refreshVersions();
              }}
              aria-label="Open Time Machine"
              className="focus-ring flex size-12 items-center justify-center rounded-xl border-2 border-border bg-card text-muted-foreground hover:text-foreground"
            >
              <History className="size-5" />
            </button>
            <Button className="h-12 px-3" onClick={() => setMentorOpen(true)} aria-label="Ask the mentor">
              <Sparkles className="size-5" />
              <span className="hidden sm:inline">Mentor</span>
            </Button>
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Editor mode"
            className="flex items-center gap-1 rounded-2xl bg-muted p-1"
          >
            {MODES.map((item) => (
              <button
                key={item.value}
                type="button"
                role="tab"
                aria-selected={mode === item.value}
                onClick={() => setMode(item.value)}
                className={cn(
                  "focus-ring flex min-h-12 items-center gap-1.5 rounded-xl px-3 text-[15px] font-bold transition-colors",
                  mode === item.value
                    ? "bg-card text-foreground shadow-e1"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </div>
          <p className="px-1 text-xs font-semibold text-muted-foreground">
            Saves automatically · {tierLabel(profile.tier)} mode
          </p>
        </div>
        {origin ? (
          origin.title ? (
            <Link
              to={`/${origin.kind === "lesson" ? "learn" : "challenges"}/${origin.slug}`}
              className="focus-ring mt-1 inline-flex min-h-9 items-center gap-1.5 pl-14 text-sm font-bold text-primary hover:underline"
            >
              <BookOpen className="size-4" />
              From {origin.kind}: {origin.title}
            </Link>
          ) : (
            <p className="mt-1 flex min-h-9 items-center gap-1.5 pl-14 text-sm font-bold text-muted-foreground">
              <BookOpen className="size-4" />
              From {origin.kind}: {origin.slug}
            </p>
          )
        ) : null}
        {origin?.next ? (
          <p className="mt-1 pl-14 text-sm text-muted-foreground">
            <span className="font-bold">What&apos;s next:</span>{" "}
            <Link
              to={origin.next.to}
              className="focus-ring inline-flex min-h-9 items-center font-bold text-primary hover:underline"
            >
              {origin.next.label}
            </Link>
          </p>
        ) : null}
      </header>

      <div className="min-h-0 flex-1 p-3">
        <EditorWorkspace
          className="h-full"
          pane={pane}
          onPaneChange={setPane}
          resizable
          consoleEntries={consoleLines}
          onClearConsole={() => setConsoleLines([])}
          editor={editor}
          preview={
            <SandboxPreview
              files={previewFiles}
              title="Live preview"
              soundOn={soundOn}
              onRun={() => setConsoleLines([])}
              onConsole={(entry) => setConsoleLines((prev) => [...prev.slice(-199), entry])}
              onStateChange={handleStateChange}
            />
          }
        />
      </div>

      <MentorDrawer
        open={mentorOpen}
        onOpenChange={setMentorOpen}
        profileId={profile.id}
        files={files}
        consoleOutput={consoleOutput}
      />

      <Dialog
        open={versionOpen}
        onOpenChange={(open) => {
          setVersionOpen(open);
          if (!open) setVersionLabel("");
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save a version</DialogTitle>
            <DialogDescription>
              Give this checkpoint a name. You can restore it later from the Time Machine.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="version-label">Label</Label>
            <Input
              id="version-label"
              value={versionLabel}
              onChange={(event) => setVersionLabel(event.target.value)}
              placeholder="e.g. Added a jump button"
            />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button onClick={() => void saveVersion()}>
              <Save className="size-4" />
              Save version
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={timeMachineOpen} onOpenChange={setTimeMachineOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Time Machine</DialogTitle>
            <DialogDescription>
              Restore an earlier checkpoint. Your current code is saved as a safety version
              first, so nothing is lost.
            </DialogDescription>
          </DialogHeader>

          <div className="max-h-[50vh] overflow-y-auto">
            {versionsLoading ? (
              <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" />
                Loading versions…
              </div>
            ) : versions.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                No checkpoints yet. Open the ⋯ menu and choose “Save version” to make one.
              </p>
            ) : (
              <ul className="space-y-2">
                {versions.map((version) => (
                  <li
                    key={version.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{version.label}</p>
                      <p className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="size-3" />
                        {formatDateTime(version.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary">Checkpoint</Badge>
                      {confirmRestoreId === version.id ? (
                        <>
                          <Button
                            variant="outline"
                            onClick={() => setConfirmRestoreId(null)}
                          >
                            Cancel
                          </Button>
                          <Button
                            onClick={() => void restoreVersion(version)}
                            disabled={restoringId !== null}
                          >
                            {restoringId === version.id ? (
                              <Loader2 className="size-4 animate-spin" />
                            ) : null}
                            Confirm restore
                          </Button>
                        </>
                      ) : (
                        <Button
                          variant="outline"
                          onClick={() => setConfirmRestoreId(version.id)}
                        >
                          Restore
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Close</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
