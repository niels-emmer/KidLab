import * as React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, CheckCircle2, PlayCircle } from "lucide-react";
import { api, type Lesson, type LessonTier } from "@/lib/api";
import { PageHeading } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

type Filter = "all" | LessonTier;

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All tiers" },
  { value: "explorer", label: "Explorer" },
  { value: "builder", label: "Builder" },
  { value: "both", label: "Bonuses" },
];

export function tierBadgeTone(tier: LessonTier): "accent" | "default" | "warning" {
  if (tier === "explorer") return "accent";
  if (tier === "builder") return "default";
  return "warning";
}

export function tierName(tier: LessonTier): string {
  if (tier === "both") return "Bonus";
  return tier === "explorer" ? "Explorer" : "Builder";
}

export function LearnPage() {
  const [lessons, setLessons] = React.useState<Lesson[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [filter, setFilter] = React.useState<Filter>("all");

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await api.listLessons();
      setLessons(list);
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
    // Bonuses ("both") are always shown alongside a specific tier.
    return sorted.filter(
      (lesson) => lesson.tier === "both" || lesson.tier === filter,
    );
  }, [lessons, filter]);

  return (
    <div>
      <PageHeading
        eyebrow="Study & Video Hub"
        title="Learn"
        description="Watch, read, and then build it yourself. Every lesson can become a project."
        actions={
          <div className="w-full sm:w-52">
            <label htmlFor="tier-filter" className="sr-only">
              Filter lessons by tier
            </label>
            <Select value={filter} onValueChange={(value) => setFilter(value as Filter)}>
              <SelectTrigger id="tier-filter" aria-label="Filter lessons by tier">
                <SelectValue placeholder="Filter" />
              </SelectTrigger>
              <SelectContent>
                {FILTERS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        }
      />

      {loading ? (
        <LoadingState label="Loading lessons…" />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : visible.length === 0 ? (
        <EmptyState
          title="No lessons here yet"
          message="A parent can add lessons in the Parent area."
        />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((lesson) => (
            <li key={lesson.id}>
              <Link
                to={`/learn/${lesson.slug}`}
                className={cn(
                  "focus-ring group flex h-full flex-col gap-3 rounded-2xl border border-border bg-card p-5 shadow-sm transition-all",
                  "hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-soft",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <BookOpen className="size-5" />
                  </span>
                  <div className="flex items-center gap-1.5">
                    {lesson.videoUrl || lesson.videoPath ? (
                      <PlayCircle className="size-4 text-muted-foreground" aria-label="Has video" />
                    ) : null}
                    {lesson.diagram ? (
                      <CheckCircle2 className="size-4 text-muted-foreground" aria-label="Has diagram" />
                    ) : null}
                    <Badge variant={tierBadgeTone(lesson.tier)}>{tierName(lesson.tier)}</Badge>
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-lg font-bold leading-tight">{lesson.title}</h2>
                  <p className="mt-1 line-clamp-3 text-sm text-muted-foreground">
                    {lesson.summary}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-sm font-bold text-primary">
                  Open lesson
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
