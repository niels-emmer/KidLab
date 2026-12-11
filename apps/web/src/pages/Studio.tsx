import * as React from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Clock, FolderOpen, Loader2, MoreHorizontal, Plus, Trash2 } from "lucide-react";
import { api, type Lesson, type ProjectSummary } from "@/lib/api";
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
import { ErrorState, LoadingState } from "@/components/States";
import { ArtIcon, Mascot, SectionArt } from "@/components/Art";
import { TEMPLATES, getTemplate, templateLabel, tierBadge, type StarterTemplate } from "@/lib/templates";
import { MAKE_FROM_STARTER } from "@/lib/flow";
import { formatRelative } from "@/lib/utils";

function TemplateCard({
  template,
  creating,
  busy,
  onCreate,
}: {
  template: StarterTemplate;
  /** This card's own request is in flight. */
  creating: boolean;
  /** Any card's request is in flight, so every Create button is disabled. */
  busy: boolean;
  onCreate: (template: StarterTemplate) => void;
}) {
  return (
    <div className="flex h-full flex-col gap-3 rounded-3xl border-[3px] border-border bg-card p-5 shadow-[0_6px_0_hsl(var(--secondary))] transition-all hover:-translate-y-0.5 hover:border-accent-coral/30 hover:shadow-e2">
      <div className="flex items-start justify-between gap-2">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-secondary text-3xl">
          {template.emoji}
        </span>
        <Badge
          variant={template.tier === "explorer" ? "mint" : template.tier === "builder" ? "grape" : "sky"}
        >
          {tierBadge(template.tier)}
        </Badge>
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="text-xl font-extrabold leading-tight tracking-tight">{template.title}</h3>
        <p className="mt-1 text-[15px] leading-snug text-muted-foreground">{template.description}</p>
        {template.needsKeyboard ? (
          <span className="mt-2 inline-flex items-center gap-1 rounded-full border-2 border-warning-fill/50 bg-accent-sunshine-soft px-2.5 py-0.5 text-xs font-extrabold text-warning">
            Needs a keyboard
          </span>
        ) : null}
      </div>
      <Button onClick={() => onCreate(template)} disabled={busy} className="w-full">
        {creating ? <Loader2 className="size-5 animate-spin" /> : <Plus className="size-5" />}
        Create
      </Button>
    </div>
  );
}

export function StudioPage() {
  const { profile } = useProfile();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [projects, setProjects] = React.useState<ProjectSummary[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [creatingId, setCreatingId] = React.useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<ProjectSummary | null>(null);
  const [searchParams] = useSearchParams();
  const lessonSlug = searchParams.get("lesson") ?? "";
  /** When arriving from a lesson, the starters its Make contract recommends. */
  const [recommended, setRecommended] = React.useState<{
    lesson: Lesson;
    templates: StarterTemplate[];
  } | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const load = React.useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError(null);
    try {
      const list = await api.listProjects(profile.id);
      setProjects(
        [...list].sort(
          (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your projects.");
    } finally {
      setLoading(false);
    }
  }, [profile]);

  React.useEffect(() => {
    void load();
  }, [load]);

  React.useEffect(() => {
    if (!lessonSlug) {
      setRecommended(null);
      return;
    }
    let cancelled = false;
    api
      .getLesson(lessonSlug)
      .then((lesson) => {
        if (cancelled) return;
        const ids = [
          ...(lesson.makeTemplateId && lesson.makeTemplateId !== MAKE_FROM_STARTER
            ? [lesson.makeTemplateId]
            : []),
          ...(lesson.alternativeTemplateIds ?? []),
        ];
        const seen = new Set<string>();
        const templates: StarterTemplate[] = [];
        for (const id of ids) {
          if (seen.has(id)) continue;
          seen.add(id);
          const template = getTemplate(id);
          if (template) templates.push(template);
        }
        setRecommended({ lesson, templates });
      })
      .catch(() => {
        if (!cancelled) setRecommended(null);
      });
    return () => {
      cancelled = true;
    };
  }, [lessonSlug]);

  async function createFromTemplate(template: StarterTemplate) {
    if (!profile) return;
    setCreatingId(template.id);
    try {
      const project = await api.createProject({
        profileId: profile.id,
        title: template.title,
        template: template.id,
        files: template.files,
        sourceKind: "template",
        sourceSlug: template.id,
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

  // Order, never filter (INV-12): an Explorer sees explorer → both → builder,
  // a Builder sees the reverse, declaration order within each group.
  const rank = (template: StarterTemplate): number => {
    if (profile.tier === "explorer") {
      return template.tier === "explorer" ? 0 : template.tier === "both" ? 1 : 2;
    }
    return template.tier === "builder" ? 0 : template.tier === "both" ? 1 : 2;
  };
  const orderedTemplates = TEMPLATES.map((template, index) => ({ template, index }))
    .sort((a, b) => rank(a.template) - rank(b.template) || a.index - b.index)
    .map(({ template }) => template);

  return (
    <div className="space-y-9">
      <PageHeading
        eyebrow="Make something"
        title="Studio"
        icon={<SectionArt name="palette" tone="bg-accent-grape-soft" />}
        description="Pick a starter, or jump back into a project. Your code saves automatically."
      />

      <section aria-label="Your projects">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-2xl font-extrabold tracking-tight">Continue</h2>
          {projects.length > 0 ? (
            <span className="text-sm font-bold text-muted-foreground">
              {projects.length} project{projects.length === 1 ? "" : "s"}
            </span>
          ) : null}
        </div>
        {loading ? (
          <LoadingState label="Loading your projects…" />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : projects.length === 0 ? (
          <div className="flex flex-wrap items-center gap-4 rounded-3xl border-2 border-dashed border-border bg-card/60 p-6">
            <Mascot mood="smile" className="size-20" />
            <div className="min-w-0 flex-1">
              <p className="text-lg font-extrabold">No projects yet</p>
              <p className="text-[15px] text-muted-foreground">
                Pick a starter below and your first project will appear here.
              </p>
            </div>
          </div>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {projects.map((project) => (
              <li key={project.id}>
                <div className="group flex h-full flex-col gap-3 rounded-3xl border-[3px] border-border bg-card p-5 shadow-[0_6px_0_hsl(var(--secondary))] transition-all hover:-translate-y-0.5 hover:border-accent-coral/30 hover:shadow-e2">
                  <div className="flex items-start justify-between gap-2">
                    <span className="flex size-12 items-center justify-center rounded-2xl bg-accent-grape-soft text-[hsl(var(--accent-grape))]">
                      <FolderOpen className="size-6" />
                    </span>
                    <details className="relative">
                      <summary
                        className="focus-ring flex size-12 cursor-pointer list-none items-center justify-center rounded-xl text-muted-foreground hover:bg-secondary hover:text-foreground [&::-webkit-details-marker]:hidden"
                        aria-label={`More actions for ${project.title}`}
                      >
                        <MoreHorizontal className="size-5" />
                      </summary>
                      <div className="absolute right-0 z-20 mt-1 w-48 rounded-2xl border border-border bg-card p-2 shadow-e3">
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteTarget(project);
                            (document.activeElement as HTMLElement | null)?.closest("details")?.removeAttribute("open");
                          }}
                          className="focus-ring flex min-h-12 w-full items-center gap-2 rounded-xl px-3 text-left text-sm font-bold text-destructive hover:bg-danger-soft"
                        >
                          <Trash2 className="size-4" />
                          Delete project
                        </button>
                      </div>
                    </details>
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-xl font-extrabold tracking-tight">{project.title}</h3>
                    <p className="mt-1 text-sm font-semibold text-muted-foreground">
                      {templateLabel(project.template)}
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Clock className="size-3.5" />
                      Edited {formatRelative(project.updatedAt)}
                    </p>
                  </div>
                  <Button className="w-full" onClick={() => navigate(`/studio/${project.id}`)}>
                    Open project
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {recommended && recommended.templates.length > 0 ? (
        <section aria-label={`Recommended for ${recommended.lesson.title}`}>
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-2xl font-extrabold tracking-tight">
              Recommended for {recommended.lesson.title}
            </h2>
            <Link
              to={`/learn/${recommended.lesson.slug}`}
              className="focus-ring inline-flex min-h-11 items-center text-sm font-bold text-primary hover:underline"
            >
              Back to the lesson
            </Link>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {recommended.templates.map((template) => (
              <li key={template.id}>
                <TemplateCard
                  template={template}
                  creating={creatingId === template.id}
                  busy={creatingId !== null}
                  onCreate={(next) => void createFromTemplate(next)}
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-label="Templates">
        <h2 className="mb-3 flex items-center gap-2 text-2xl font-extrabold tracking-tight">
          <ArtIcon name="rocket" className="size-8" />
          Start something new
        </h2>
        {profile.tier === "explorer" ? (
          <p className="mb-3 text-sm font-bold text-muted-foreground">
            Start at the top. The bigger ones need a keyboard.
          </p>
        ) : null}
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {orderedTemplates.map((template) => (
            <li key={template.id}>
              <TemplateCard
                template={template}
                creating={creatingId === template.id}
                busy={creatingId !== null}
                onCreate={(next) => void createFromTemplate(next)}
              />
            </li>
          ))}
        </ul>
      </section>

      <Dialog open={deleteTarget !== null} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this project?</DialogTitle>
            <DialogDescription>
              “{deleteTarget?.title}” and its saved versions will be removed. This can't be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Keep it</Button>
            </DialogClose>
            <Button variant="destructive" onClick={() => void confirmDelete()} disabled={deleting}>
              {deleting ? <Loader2 className="size-5 animate-spin" /> : <Trash2 className="size-5" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
