import * as React from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, BookOpen, CheckCircle2, Circle, Swords, Wand2 } from "lucide-react";
import { api, type ChallengeSummary, type Lesson, type LessonTier } from "@/lib/api";
import { PageHeading } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { SectionArt } from "@/components/Art";
import { tierBadgeTone, tierName } from "@/pages/Learn";
import { challengeMakeRoute, makeRouteLabel } from "@/lib/flow";
import { cn } from "@/lib/utils";

type Filter = "all" | Exclude<LessonTier, "both">;

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All levels" },
  { value: "explorer", label: "Explorer" },
  { value: "builder", label: "Builder" },
];

export function ChallengesPage() {
  const [searchParams] = useSearchParams();
  const lessonFilter = searchParams.get("lesson");
  const [challenges, setChallenges] = React.useState<ChallengeSummary[]>([]);
  const [lessons, setLessons] = React.useState<Lesson[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [filter, setFilter] = React.useState<Filter>("all");
  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // Lessons are read too so `?lesson=<slug>` can show only that lesson's
      // missions and the banner can name it. If they fail, the full list still
      // renders instead of blocking Play.
      const [nextChallenges, nextLessons] = await Promise.all([
        api.listChallenges(),
        api.listLessons().catch(() => [] as Lesson[]),
      ]);
      setChallenges(nextChallenges);
      setLessons(nextLessons);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load challenges.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const activeLesson = lessonFilter
    ? lessons.find((lesson) => lesson.slug === lessonFilter)
    : undefined;

  const visible = React.useMemo(() => {
    let list = [...challenges].sort((a, b) => a.order - b.order);
    if (filter !== "all") {
      list = list.filter((challenge) => challenge.tier === "both" || challenge.tier === filter);
    }
    if (lessonFilter) {
      const missionSlugs = new Set(activeLesson?.challengeSlugs ?? []);
      list = list.filter((challenge) => missionSlugs.has(challenge.slug));
    }
    return list;
  }, [challenges, filter, lessonFilter, activeLesson]);

  return (
    <div>
      <PageHeading
        eyebrow="Puzzles to solve"
        title="Play"
        icon={<SectionArt name="beaker" tone="bg-accent-bubblegum-soft" />}
        description="Read the goal, make the checks pass, and use a clue when you want one. No timer, no rush."
      />

      {lessonFilter ? (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-border bg-accent-sky-soft px-4 py-3">
          <p className="flex min-w-0 items-center gap-2 text-[15px] font-bold">
            <BookOpen className="size-5 shrink-0" />
            <span className="min-w-0 truncate">
              Missions from {activeLesson ? activeLesson.title : "this lesson"}
            </span>
          </p>
          <Link
            to="/challenges"
            className="focus-ring inline-flex min-h-12 items-center text-sm font-bold text-primary hover:underline"
          >
            Show all missions
          </Link>
        </div>
      ) : null}

      <div
        role="group"
        aria-label="Filter challenges by level"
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
        <LoadingState label="Loading challenges…" />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : visible.length === 0 ? (
        <EmptyState
          title={lessonFilter ? "No missions for this lesson yet" : "No challenges here yet"}
          message={
            lessonFilter
              ? "Show all missions to pick another one."
              : "A parent can add challenges in the Grown-ups area."
          }
        />
      ) : (
        <ul className="grid gap-5 md:grid-cols-2">
          {visible.map((challenge) => {
            const done = Boolean(challenge.completed);
            return (
              <li key={challenge.id}>
                <Link
                  to={`/challenges/${challenge.slug}`}
                  className={cn(
                    "focus-ring group flex h-full flex-col gap-3 rounded-3xl border-[3px] bg-card p-5 shadow-[0_6px_0_hsl(var(--secondary))] transition-all hover:-translate-y-1 hover:border-accent-coral/30 hover:shadow-e2 sm:p-6",
                    done ? "border-success/40" : "border-border",
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex size-14 items-center justify-center rounded-2xl bg-accent-bubblegum-soft text-[hsl(var(--accent-bubblegum))]">
                      <Swords className="size-7" />
                    </span>
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {challenge.kind === "ruleworld" ? (
                        <Badge variant="bubblegum">Rule world</Badge>
                      ) : challenge.kind === "choice" ? (
                        <Badge variant="sunshine">Pick one</Badge>
                      ) : challenge.kind === "turtle" ? (
                        <Badge variant="sky">Turtle</Badge>
                      ) : challenge.kind === "builder" ? (
                        <Badge variant="mint">Drag &amp; drop</Badge>
                      ) : challenge.kind === "sequence" ? (
                        <Badge variant="grape">Order it</Badge>
                      ) : challenge.kind === "htmllab" ? (
                        <Badge variant="sky">Page boxes</Badge>
                      ) : null}
                      <Badge variant={tierBadgeTone(challenge.tier)}>
                        {tierName(challenge.tier)}
                      </Badge>
                      {done ? (
                        <span
                          className="inline-flex items-center gap-1 text-xs font-bold text-success"
                          title="Saved on this device"
                        >
                          <CheckCircle2 className="size-4" />
                          Done here
                        </span>
                      ) : (
                        <Circle className="size-4 text-muted-foreground/40" aria-label="Not done yet" />
                      )}
                    </div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-[22px] font-extrabold leading-tight tracking-tight">
                      {challenge.title}
                    </h2>
                    <p className="mt-1 line-clamp-2 text-[15px] leading-snug text-muted-foreground">
                      {challenge.summary}
                    </p>
                  </div>
                  <span className="inline-flex items-center justify-between gap-2 text-[15px] font-extrabold text-primary">
                    <span className="inline-flex items-center gap-2">
                      {done ? "Play again" : "Start challenge"}
                      <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                    </span>
                    {(() => {
                      const route = challengeMakeRoute(challenge.slug, challenge.kind ?? "code");
                      return route ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-muted-foreground">
                          <Wand2 className="size-3.5" />
                          {makeRouteLabel(route)}
                        </span>
                      ) : null;
                    })()}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <p className="mt-5 text-sm text-muted-foreground">
        “Done here” is saved in this browser on this device.
      </p>
    </div>
  );
}
