import * as React from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Clock,
  Code2,
  History,
  Loader2,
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
import { useProfile } from "@/contexts/ProfileProvider";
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
import { ExplorerBuilder } from "@/components/ExplorerBuilder";
import { AgentWorkflow } from "@/components/AgentWorkflow";
import { MentorDrawer } from "@/components/MentorDrawer";
import { ErrorState, LoadingState } from "@/components/States";
import { formatDateTime, cn } from "@/lib/utils";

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
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [title, setTitle] = React.useState("");
  const [files, setFiles] = React.useState<ProjectFiles>({ html: "", css: "", js: "" });
  const [saveState, setSaveState] = React.useState<SaveState>("idle");

  const [mode, setMode] = React.useState<EditorMode>("builder");
  const [activeFile, setActiveFile] = React.useState<EditorFile>("html");
  const [pane, setPane] = React.useState<WorkspacePane>("code");
  const [consoleLines, setConsoleLines] = React.useState<ConsoleEntry[]>([]);
  const [previewFiles, setPreviewFiles] = React.useState<ProjectFiles>({
    html: "",
    css: "",
    js: "",
  });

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
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load this project.");
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  React.useEffect(() => {
    void load();
  }, [load]);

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

  // Debounce the preview so typing doesn't reload the iframe constantly.
  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setPreviewFiles(files);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [files]);

  function updateFile(file: EditorFile, value: string) {
    setFiles((prev) => ({ ...prev, [file]: value }));
  }

  function replaceFiles(next: ProjectFiles) {
    setFiles(next);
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
      <ExplorerBuilder files={files} onChange={replaceFiles} />
    ) : (
      <AgentWorkflow
        profileId={profile.id}
        files={files}
        consoleOutput={consoleOutput}
        onApply={replaceFiles}
      />
    );

  return (
    <div className="flex h-[100dvh] flex-col bg-background">
      <header className="flex flex-wrap items-center gap-2 border-b border-border bg-background px-3 py-2">
        <Link
          to="/studio"
          aria-label="Back to Studio"
          className="focus-ring flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <ArrowLeft className="size-5" />
        </Link>

        <Input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          aria-label="Project title"
          className="h-9 w-full max-w-[16rem] border-transparent bg-muted text-base font-bold focus-visible:border-input"
        />

        <div
          role="tablist"
          aria-label="Editor mode"
          className="flex items-center gap-1 rounded-xl bg-muted p-1"
        >
          {MODES.map((item) => (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={mode === item.value}
              onClick={() => setMode(item.value)}
              className={cn(
                "focus-ring flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-semibold transition-colors sm:px-3",
                mode === item.value
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {item.icon}
              <span className="hidden sm:inline">{item.label}</span>
            </button>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-1.5">
          <span
            aria-live="polite"
            className={cn(
              "hidden items-center gap-1.5 text-xs font-semibold sm:flex",
              saveState === "error" ? "text-destructive" : "text-muted-foreground",
            )}
          >
            {saveState === "saving" ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                Saving…
              </>
            ) : saveState === "error" ? (
              <>
                <AlertTriangle className="size-3.5" />
                Not saved
              </>
            ) : (
              <>
                <Check className="size-3.5 text-success" />
                Saved
              </>
            )}
          </span>

          <Button variant="outline" size="sm" onClick={() => setVersionOpen(true)}>
            <Save className="size-4" />
            <span className="hidden md:inline">Save version</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setTimeMachineOpen(true);
              void refreshVersions();
            }}
          >
            <History className="size-4" />
            <span className="hidden md:inline">Time Machine</span>
          </Button>
          <Button size="sm" onClick={() => setMentorOpen(true)}>
            <Sparkles className="size-4" />
            <span className="hidden sm:inline">Mentor</span>
          </Button>
        </div>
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
              onRun={() => setConsoleLines([])}
              onConsole={(entry) => setConsoleLines((prev) => [...prev.slice(-199), entry])}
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
                No versions yet. Use “Save version” to create your first checkpoint.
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
                            size="sm"
                            variant="outline"
                            onClick={() => setConfirmRestoreId(null)}
                          >
                            Cancel
                          </Button>
                          <Button
                            size="sm"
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
                          size="sm"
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
