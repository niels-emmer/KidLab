import * as React from "react";
import { useNavigate } from "react-router-dom";
import { Clock, FolderOpen, Loader2, Plus, Trash2 } from "lucide-react";
import { api, type ProjectSummary } from "@/lib/api";
import { useProfile } from "@/contexts/ProfileProvider";
import { useToast } from "@/components/ui/toast";
import { PageHeading } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { TEMPLATES, type StarterTemplate } from "@/lib/templates";
import { formatRelative, cn } from "@/lib/utils";

export function StudioPage() {
  const { profile } = useProfile();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [projects, setProjects] = React.useState<ProjectSummary[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [creatingId, setCreatingId] = React.useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<ProjectSummary | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const load = React.useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError(null);
    try {
      setProjects(await api.listProjects(profile.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your projects.");
    } finally {
      setLoading(false);
    }
  }, [profile]);

  React.useEffect(() => {
    void load();
  }, [load]);

  async function createFromTemplate(template: StarterTemplate) {
    if (!profile) return;
    setCreatingId(template.id);
    try {
      const project = await api.createProject({
        profileId: profile.id,
        title: template.title,
        template: template.id,
        files: template.files,
      });
      navigate(`/studio/${project.id}`);
    } catch (err) {
      toast({
        title: "Couldn't create the project",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "error",
      });
      setCreatingId(null);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteProject(deleteTarget.id);
      setProjects((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      toast({ title: "Project deleted", variant: "success" });
      setDeleteTarget(null);
    } catch (err) {
      toast({
        title: "Couldn't delete",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "error",
      });
    } finally {
      setDeleting(false);
    }
  }

  if (!profile) return null;

  return (
    <div className="space-y-8">
      <PageHeading
        eyebrow="Make something"
        title="Studio"
        description="Pick a starter, or jump back into a project. Your code saves automatically."
      />

      <section aria-label="Templates">
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-muted-foreground">
          Start a new project
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {TEMPLATES.map((template) => (
            <li key={template.id}>
              <div className="flex h-full flex-col gap-3 rounded-2xl border border-border bg-card p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-soft">
                <div className="flex items-start justify-between gap-2">
                  <span className="flex size-12 items-center justify-center rounded-xl bg-secondary text-2xl">
                    {template.emoji}
                  </span>
                  <Badge variant={template.tier === "explorer" ? "accent" : "default"}>
                    {template.tier === "explorer" ? "Explorer" : "Builder"}
                  </Badge>
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-lg font-bold leading-tight">{template.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{template.description}</p>
                </div>
                <Button
                  onClick={() => void createFromTemplate(template)}
                  disabled={creatingId !== null}
                  className="w-full"
                >
                  {creatingId === template.id ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Plus className="size-4" />
                  )}
                  Create
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Your projects">
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-muted-foreground">
          Your projects
        </h2>
        {loading ? (
          <LoadingState label="Loading your projects…" />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : projects.length === 0 ? (
          <EmptyState
            title="No projects yet"
            message="Create one from a starter above and it will appear here."
          />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {projects.map((project) => (
              <li key={project.id}>
                <div className="group flex h-full flex-col gap-3 rounded-2xl border border-border bg-card p-5 shadow-sm transition-all hover:border-primary/40 hover:shadow-soft">
                  <div className="flex items-start justify-between gap-2">
                    <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <FolderOpen className="size-5" />
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete ${project.title}`}
                      onClick={() => setDeleteTarget(project)}
                      className="size-9 text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-lg font-bold">{project.title}</h3>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Clock className="size-3.5" />
                      Edited {formatRelative(project.updatedAt)}
                    </p>
                    <p className="mt-1 truncate text-xs text-muted-foreground/80">
                      {project.template}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    className={cn("w-full")}
                    onClick={() => navigate(`/studio/${project.id}`)}
                  >
                    Open
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Dialog open={deleteTarget !== null} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this project?</DialogTitle>
            <DialogDescription>
              “{deleteTarget?.title}” and its versions will be removed. This can't be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Keep it</Button>
            </DialogClose>
            <Button variant="destructive" onClick={() => void confirmDelete()} disabled={deleting}>
              {deleting ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
