import * as React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, CheckCircle2, PlayCircle, Sparkles, Wand2 } from "lucide-react";
import { api, type Lesson, type LessonTier } from "@/lib/api";
import { PageHeading } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { SectionArt } from "@/components/Art";
import { makeRouteLabel } from "@/lib/flow";
import { cn } from "@/lib/utils";

type Filter = "all" | Exclude<LessonTier, "both">;

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All levels" },
  { value: "explorer", label: "Explorer" },
  { value: "builder", label: "Builder" },
];

export function tierBadgeTone(tier: LessonTier): "mint" | "grape" | "secondary" {
  if (tier === "explorer") return "mint";
  if (tier === "builder") return "grape";
  return "secondary";
}

export function tierName(tier: LessonTier): string {
  if (tier === "both") return "For everyone";
  return tier === "explorer" ? "Explorer" : "Builder";
}

const TILE_TONES = [
  "bg-accent-sky-soft text-[hsl(var(--accent-sky))]",
  "bg-accent-mint-soft text-[hsl(var(--accent-mint))]",
  "bg-accent-grape-soft text-[hsl(var(--accent-grape))]",
  "bg-accent-sunshine-soft text-[hsl(var(--accent-sunshine))]",
];

export function LearnPage() {
  const [lessons, setLessons] = React.useState<Lesson[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [filter, setFilter] = React.useState<Filter>("all");
  const [opened, setOpened] = React.useState<string[]>([]);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [nextLessons, progress] = await Promise.all([api.listLessons(), api.getProgress()]);
      setLessons(nextLessons);
      setOpened(progress.lessons);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load lessons.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const visible = React.useMemo(() => {
    const sorted = [...lessons].sort((a, b) => a.order - b.order);
    if (filter === "all") return sorted;
    return sorted.filter((lesson) => lesson.tier === "both" || lesson.tier === filter);
  }, [lessons, filter]);

  return (
    <div>
      <PageHeading
        eyebrow="Learn something new"
        title="Learn"
        icon={<SectionArt name="notebook" tone="bg-accent-sky-soft" />}
        description="Watch, read, and then build it yourself. Every lesson can become a project."
      />

      <div
        role="group"
        aria-label="Filter lessons by level"
        className="mb-6 flex flex-wrap gap-2"
      >
        {FILTERS.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => setFilter(option.value)}
            aria-pressed={filter === option.value}
            className={cn(
              "focus-ring min-h-12 rounded-full border-2 px-5 text-[15px] font-bold transition-colors",
              filter === option.value
                ? "border-accent-coral bg-accent-coral text-[#1B1206]"
                : "border-border bg-card text-muted-foreground hover:border-accent-coral/40 hover:text-foreground",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingState label="Loading lessons…" />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : visible.length === 0 ? (
        <EmptyState
          title="No lessons here yet"
          message="A parent can add lessons in the Grown-ups area."
        />
      ) : (
        <ul className="grid gap-5 md:grid-cols-2">
          {visible.map((lesson, index) => {
            const wasOpened = opened.includes(lesson.slug);
            return (
              <li key={lesson.id}>
                <Link
                  to={`/learn/${lesson.slug}`}
                  className="focus-ring group flex h-full flex-col gap-3 rounded-3xl border-[3px] border-border bg-card p-5 shadow-[0_6px_0_hsl(var(--secondary))] transition-all hover:-translate-y-1 hover:border-accent-coral/30 hover:shadow-e2 sm:p-6"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span
                      className={cn(
                        "flex size-14 items-center justify-center rounded-2xl",
                        TILE_TONES[index % TILE_TONES.length],
                      )}
                    >
                      <BookOpen className="size-7" />
                    </span>
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {wasOpened ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-success">
                          <CheckCircle2 className="size-4" />
                          Opened
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-bold text-secondary-foreground">
                          <Sparkles className="size-3" />
                          New
                        </span>
                      )}
                      {lesson.kind === "unplugged" ? <Badge variant="mint">🌿 Unplugged</Badge> : null}
                      <Badge variant={tierBadgeTone(lesson.tier)}>{tierName(lesson.tier)}</Badge>
                    </div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-[22px] font-extrabold leading-tight tracking-tight">
                      {lesson.title}
                    </h2>
                    <p className="mt-1 line-clamp-2 text-[15px] leading-snug text-muted-foreground">
                      {lesson.summary}
                    </p>
                  </div>
                  <span className="inline-flex items-center justify-between gap-2 text-[15px] font-extrabold text-primary">
                    <span className="inline-flex items-center gap-2">
                      Open lesson
                      <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                    </span>
                    {lesson.makeTemplateId ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-muted-foreground">
                        <Wand2 className="size-3.5" />
                        {makeRouteLabel(lesson.makeTemplateId)}
                      </span>
                    ) : null}
                    {lesson.videoUrl || lesson.videoPath ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                        <PlayCircle className="size-4" />
                        Video
                      </span>
                    ) : null}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
