import * as React from "react";
import { BookOpen, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { api, type Lesson, type LessonTier } from "@/lib/api";
import { useToast } from "@/components/ui/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { tierBadgeTone, tierName } from "@/pages/Learn";
import { errorMessage } from "@/lib/utils";

interface LessonForm {
  title: string;
  summary: string;
  tier: LessonTier;
  order: string;
  contentMd: string;
  videoUrl: string;
  videoPath: string;
  starterTitle: string;
  html: string;
  css: string;
  js: string;
}

const EMPTY_FORM: LessonForm = {
  title: "",
  summary: "",
  tier: "explorer",
  order: "0",
  contentMd: "",
  videoUrl: "",
  videoPath: "",
  starterTitle: "",
  html: '<main class="app">\n  <h1>Hello!</h1>\n</main>',
  css: ".app { font-family: system-ui, sans-serif; padding: 24px; }",
  js: 'console.log("Lesson starter ready");',
};

export function LessonsTab() {
  const { toast } = useToast();
  const [lessons, setLessons] = React.useState<Lesson[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Lesson | null>(null);
  const [form, setForm] = React.useState<LessonForm>(EMPTY_FORM);
  const [saving, setSaving] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<Lesson | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await api.listLessons();
      setLessons([...list].sort((a, b) => a.order - b.order));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormOpen(true);
  }

  function openEdit(lesson: Lesson) {
    setEditing(lesson);
    setForm({
      title: lesson.title,
      summary: lesson.summary,
      tier: lesson.tier,
      order: String(lesson.order),
      contentMd: lesson.contentMd,
      videoUrl: lesson.videoUrl ?? "",
      videoPath: lesson.videoPath ?? "",
      starterTitle: lesson.starter?.title ?? "",
      html: lesson.starter?.files.html ?? "",
      css: lesson.starter?.files.css ?? "",
      js: lesson.starter?.files.js ?? "",
    });
    setFormOpen(true);
  }

  async function submit() {
    if (!form.title.trim()) {
      toast({ title: "Add a lesson title", variant: "warning" });
      return;
    }
    setSaving(true);
    const body = {
      title: form.title.trim(),
      summary: form.summary.trim(),
      tier: form.tier,
      order: Number(form.order) || 0,
      contentMd: form.contentMd,
      videoUrl: form.videoUrl.trim() || null,
      videoPath: form.videoPath.trim() || null,
      starter: {
        title: form.starterTitle.trim() || form.title.trim(),
        files: { html: form.html, css: form.css, js: form.js },
      },
    };
    try {
      if (editing) {
        await api.updateLesson(editing.id, body);
        toast({ title: "Lesson updated", variant: "success" });
      } else {
        await api.createLesson(body);
        toast({ title: "Lesson added", variant: "success" });
      }
      setFormOpen(false);
      await load();
    } catch (err) {
      toast({ title: "Couldn't save the lesson", description: errorMessage(err), variant: "error" });
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteLesson(deleteTarget.id);
      setLessons((prev) => prev.filter((lesson) => lesson.id !== deleteTarget.id));
      toast({ title: "Lesson deleted", variant: "success" });
      setDeleteTarget(null);
    } catch (err) {
      toast({ title: "Couldn't delete the lesson", description: errorMessage(err), variant: "error" });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Lessons appear in the Learn hub. Add markdown content, an optional video, and starter
          code.
        </p>
        <Button onClick={openCreate}>
          <Plus className="size-4" />
          Add lesson
        </Button>
      </div>

      {loading ? (
        <LoadingState label="Loading lessons…" />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : lessons.length === 0 ? (
        <EmptyState title="No lessons yet" message="Add the first lesson for your learners." />
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {lessons.map((lesson) => (
            <li key={lesson.id} className="flex flex-wrap items-center gap-3 p-4">
              <span className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <BookOpen className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-bold">{lesson.title}</p>
                <p className="truncate text-xs text-muted-foreground">
                  #{lesson.order} · {lesson.slug}
                </p>
              </div>
              <Badge variant={tierBadgeTone(lesson.tier)}>{tierName(lesson.tier)}</Badge>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon" aria-label={`Edit ${lesson.title}`} onClick={() => openEdit(lesson)}>
                  <Pencil className="size-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Delete ${lesson.title}`}
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() => setDeleteTarget(lesson)}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit lesson" : "Add a lesson"}</DialogTitle>
            <DialogDescription>
              Content is markdown. Video can be a YouTube link or a local media path like
              /media/intro.mp4.
            </DialogDescription>
          </DialogHeader>

          <div className="scrollbar-thin max-h-[60vh] space-y-4 overflow-y-auto pr-1">
            <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
              <div className="space-y-2">
                <Label htmlFor="lesson-title">Title</Label>
                <Input
                  id="lesson-title"
                  value={form.title}
                  onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lesson-order">Order</Label>
                <Input
                  id="lesson-order"
                  type="number"
                  value={form.order}
                  onChange={(event) => setForm((prev) => ({ ...prev, order: event.target.value }))}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="lesson-tier">Tier</Label>
                <Select
                  value={form.tier}
                  onValueChange={(value) =>
                    setForm((prev) => ({ ...prev, tier: value as LessonTier }))
                  }
                >
                  <SelectTrigger id="lesson-tier">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="explorer">Explorer</SelectItem>
                    <SelectItem value="builder">Builder</SelectItem>
                    <SelectItem value="both">Bonus (both)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="lesson-summary">Summary</Label>
                <Input
                  id="lesson-summary"
                  value={form.summary}
                  onChange={(event) => setForm((prev) => ({ ...prev, summary: event.target.value }))}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="lesson-content">Content (markdown)</Label>
              <Textarea
                id="lesson-content"
                value={form.contentMd}
                onChange={(event) => setForm((prev) => ({ ...prev, contentMd: event.target.value }))}
                className="min-h-[160px] font-mono text-[13px]"
                placeholder="# Lesson title&#10;&#10;Write the lesson here…"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="lesson-video-url">Video URL (YouTube or other)</Label>
                <Input
                  id="lesson-video-url"
                  value={form.videoUrl}
                  onChange={(event) => setForm((prev) => ({ ...prev, videoUrl: event.target.value }))}
                  placeholder="https://youtu.be/…"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lesson-video-path">Local media path</Label>
                <Input
                  id="lesson-video-path"
                  value={form.videoPath}
                  onChange={(event) => setForm((prev) => ({ ...prev, videoPath: event.target.value }))}
                  placeholder="/media/intro.mp4"
                />
              </div>
            </div>

            <div className="rounded-xl border border-border p-4">
              <p className="mb-3 text-sm font-bold">Starter project</p>
              <div className="space-y-2">
                <Label htmlFor="lesson-starter-title">Project title</Label>
                <Input
                  id="lesson-starter-title"
                  value={form.starterTitle}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, starterTitle: event.target.value }))
                  }
                  placeholder="Defaults to the lesson title"
                />
              </div>
              <div className="mt-3 grid gap-3 lg:grid-cols-3">
                {(["html", "css", "js"] as const).map((key) => (
                  <div key={key} className="space-y-1.5">
                    <Label htmlFor={`lesson-starter-${key}`} className="text-xs uppercase">
                      {key}
                    </Label>
                    <Textarea
                      id={`lesson-starter-${key}`}
                      value={form[key]}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, [key]: event.target.value }))
                      }
                      className="min-h-[120px] font-mono text-[12px]"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button onClick={() => void submit()} disabled={saving}>
              {saving ? <Loader2 className="size-4 animate-spin" /> : null}
              {editing ? "Save changes" : "Add lesson"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteTarget !== null} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete “{deleteTarget?.title}”?</DialogTitle>
            <DialogDescription>
              This removes the lesson from the Learn hub. Projects already started from it are
              kept.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Keep lesson</Button>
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
