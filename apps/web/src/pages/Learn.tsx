import * as React from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Lock,
  PlayCircle,
  Sparkles,
  Wand2,
} from "lucide-react";
import { api, type Lesson, type LessonTier, type Road, type RoadLessonState } from "@/lib/api";
import { PageHeading } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { SectionArt } from "@/components/Art";
import { Progress } from "@/components/Progress";
import { RoadArt } from "@/components/RoadArt";
import { makeRouteLabel } from "@/lib/flow";
import { cn } from "@/lib/utils";

type Filter = "all" | Exclude<LessonTier, "both">;

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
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

const ACCENTS = ["sky", "mint", "grape", "sunshine"] as const;

function stateChip(state: RoadLessonState | undefined) {
  if (state === "mastered")
    return (
      <span className="inline-flex items-center gap-1 text-xs font-bold text-success">
        <CheckCircle2 className="size-4" />
        Done
      </span>
    );
  if (state === "in-progress")
    return (
      <span className="inline-flex items-center gap-1 text-xs font-bold text-[hsl(var(--accent-coral))]">
        <PlayCircle className="size-4" />
        In progress
      </span>
    );
  if (state === "locked")
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-bold text-muted-foreground">
        <Lock className="size-3" />
        Locked
      </span>
    );
  if (state === "available")
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-accent-sky-soft px-2 py-0.5 text-[11px] font-bold text-[#175A73] dark:text-accent-sky">
        <PlayCircle className="size-3" />
        Ready
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-bold text-secondary-foreground">
      <Sparkles className="size-3" />
      New
    </span>
  );
}

/** A lesson card; the markup is unchanged from the pre-road list, plus state. */
function LessonCard({
  lesson,
  index,
  state,
}: {
  lesson: Lesson;
  index: number;
  state?: RoadLessonState;
}) {
  return (
    <Link
      to={`/learn/${lesson.slug}`}
      className={cn(
        "focus-ring group flex h-full flex-col gap-3 rounded-3xl border-[3px] bg-card p-5 shadow-[0_6px_0_hsl(var(--secondary))] transition-all hover:-translate-y-1 hover:border-accent-coral/30 hover:shadow-e2 sm:p-6",
        state === "locked" ? "border-border/70" : "border-border",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <RoadArt
          artKey={`lesson/${lesson.slug}`}
          fallbackIcon={state === "locked" ? Lock : BookOpen}
          fallbackAccent={ACCENTS[index % ACCENTS.length]}
          fallbackLabel={`Illustration for ${lesson.title}`}
          ratio="1 / 1"
          className="size-14 shrink-0"
        />
        <div className="flex flex-wrap items-center justify-end gap-2">
          {stateChip(state)}
          {lesson.kind === "unplugged" ? <Badge variant="mint">🌿 Unplugged</Badge> : null}
          <Badge variant={tierBadgeTone(lesson.tier)}>{tierName(lesson.tier)}</Badge>
        </div>
      </div>
      <div className="min-w-0 flex-1">
        <h2 className="text-[22px] font-extrabold leading-tight tracking-tight">{lesson.title}</h2>
        <p className="mt-1 line-clamp-2 text-[15px] leading-snug text-muted-foreground">{lesson.summary}</p>
      </div>
      <span className="inline-flex items-center justify-between gap-2 text-[15px] font-extrabold text-primary">
        <span className="inline-flex items-center gap-2">
          {state === "locked" ? "Read it anyway" : "Open lesson"}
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
  );
}

export function LearnPage() {
  const [searchParams] = useSearchParams();
  const initialTier = searchParams.get("tier");
  const [lessons, setLessons] = React.useState<Lesson[]>([]);
  const [road, setRoad] = React.useState<Road | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [filter, setFilter] = React.useState<Filter>(
    initialTier === "explorer" || initialTier === "builder" ? initialTier : "all",
  );

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [nextLessons, nextRoad] = await Promise.all([
        api.listLessons(),
        api.getRoad().catch(() => null),
      ]);
      setLessons(nextLessons);
      setRoad(nextRoad);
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

  const stateBySlug = React.useMemo(() => {
    const map = new Map<string, RoadLessonState>();
    for (const chapter of road?.chapters ?? []) {
      for (const lesson of chapter.lessons) map.set(lesson.slug, lesson.state);
    }
    return map;
  }, [road]);

  const chapterBySlug = React.useMemo(() => {
    const map = new Map(road?.chapters.map((chapter) => [chapter.slug, chapter]) ?? []);
    return map;
  }, [road]);

  /** Group in road order; unplaced (parent-created) lessons fall into the tail. */
  const groups = React.useMemo(() => {
    const byChapter = new Map<string, Lesson[]>();
    const ungrouped: Lesson[] = [];
    for (const lesson of visible) {
      const chapterSlug = lesson.chapterSlug ?? null;
      if (chapterSlug && chapterBySlug.has(chapterSlug)) {
        const bucket = byChapter.get(chapterSlug) ?? [];
        bucket.push(lesson);
        byChapter.set(chapterSlug, bucket);
      } else {
        ungrouped.push(lesson);
      }
    }
    const ordered = [...chapterBySlug.values()]
      .sort((a, b) => a.order - b.order)
      .map((chapter) => ({ chapter, lessons: byChapter.get(chapter.slug) ?? [] }))
      .filter((entry) => entry.lessons.length > 0);
    return { ordered, ungrouped };
  }, [visible, chapterBySlug]);

  return (
    <div>
      <PageHeading
        eyebrow="Learn something new"
        title="Pick a lesson"
        icon={<SectionArt name="notebook" tone="bg-accent-sky-soft" />}
        description="Every lesson is one step on the road. Reading opens the idea; the exercises finish it."
      />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Link
          to="/road"
          className="focus-ring inline-flex min-h-12 items-center gap-2 rounded-full border-[3px] border-border bg-card px-5 text-[15px] font-extrabold text-muted-foreground transition-colors hover:border-accent-coral/40 hover:text-foreground"
        >
          <Sparkles className="size-4" />
          Back to the road
        </Link>
      </div>

      <div role="group" aria-label="Filter lessons by level" className="mb-6 flex flex-wrap gap-2">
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
        <EmptyState title="No lessons here yet" message="A parent can add lessons in the Grown-ups area." />
      ) : (
        <div className="space-y-8">
          {groups.ordered.map(({ chapter, lessons: chapterLessons }) => (
            <section key={chapter.slug} aria-label={`Chapter ${chapter.order}: ${chapter.title}`}>
              <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                <div className="flex min-w-0 items-center gap-3">
                  <RoadArt
                    artKey={chapter.art}
                    fallbackIcon={BookOpen}
                    fallbackAccent={chapter.accent}
                    fallbackLabel={`${chapter.title}: ${chapter.themeLine}`}
                    ratio="3 / 1"
                    className="w-24 shrink-0 sm:w-32"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-muted-foreground">
                      Chapter {chapter.order}
                    </p>
                    <h2 className="text-xl font-extrabold tracking-tight">{chapter.title}</h2>
                    <p className="text-sm font-semibold text-muted-foreground">{chapter.themeLine}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Progress value={chapter.progress.percent} className="w-24" aria-label={`${chapter.title} progress`} />
                  <span className="text-xs font-bold text-muted-foreground">
                    {chapter.progress.done}/{chapter.progress.total}
                  </span>
                </div>
              </div>
              <ul className="grid gap-5 md:grid-cols-2">
                {chapterLessons.map((lesson, index) => (
                  <li key={lesson.id}>
                    <LessonCard lesson={lesson} index={index} state={stateBySlug.get(lesson.slug)} />
                  </li>
                ))}
              </ul>
            </section>
          ))}

          {groups.ungrouped.length > 0 ? (
            <section aria-label="More lessons">
              <h2 className="mb-3 text-xl font-extrabold tracking-tight">More lessons</h2>
              <ul className="grid gap-5 md:grid-cols-2">
                {groups.ungrouped.map((lesson, index) => (
                  <li key={lesson.id}>
                    <LessonCard lesson={lesson} index={index} state={stateBySlug.get(lesson.slug)} />
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      )}
    </div>
  );
}
