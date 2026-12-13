import * as React from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Boxes,
  Bot,
  Brain,
  Bug,
  CheckCircle2,
  GitBranch,
  Lock,
  Map as MapIcon,
  PlayCircle,
  Repeat2,
  Sparkles,
  Trophy,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { api, type Road, type RoadLesson } from "@/lib/api";
import { useProfile } from "@/contexts/ProfileProvider";
import { Progress } from "@/components/Progress";
import { RoadArt } from "@/components/RoadArt";
import { SectionArt } from "@/components/Art";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ErrorState, LoadingState } from "@/components/States";
import { PageHeading } from "@/components/AppShell";
import { cn } from "@/lib/utils";

const CHAPTER_ICONS: Record<string, LucideIcon> = {
  "wake-up-robot": Bot,
  "lines-and-boxes": Boxes,
  "think-in-rules": GitBranch,
  "make-it-move": Repeat2,
  "build-real-things": Bug,
  "teach-the-machine": Brain,
};

function chapterIcon(slug: string): LucideIcon {
  return CHAPTER_ICONS[slug] ?? MapIcon;
}

function statusSeenKey(profileId: string): string {
  return `road-status-seen:${profileId}`;
}

function NodeIcon({ state }: { state: RoadLesson["state"] }) {
  if (state === "mastered") return <CheckCircle2 className="size-5 shrink-0 text-success" />;
  if (state === "locked") return <Lock className="size-5 shrink-0 text-muted-foreground" />;
  return (
    <PlayCircle
      className={cn("size-5 shrink-0", state === "in-progress" ? "text-[hsl(var(--accent-coral))]" : "text-[hsl(var(--accent-sky))]")}
    />
  );
}

function stateWord(state: RoadLesson["state"]): string {
  if (state === "mastered") return "Done";
  if (state === "in-progress") return "You are here";
  if (state === "available") return "Ready";
  return "Locked";
}

function chapterStateBadge(state: string) {
  if (state === "complete") return <Badge variant="success">Complete</Badge>;
  if (state === "current") return <Badge variant="coral">You are here</Badge>;
  return <Badge variant="secondary">Locked</Badge>;
}

export function RoadPage() {
  const { profile } = useProfile();
  const [road, setRoad] = React.useState<Road | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [showSummary, setShowSummary] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRoad(await api.getRoad());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your road.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  // One summary card on the first visit after an upgrade: statuses are derived
  // from real evidence, so a 1.6 child may already be a Rule Keeper. Never a
  // modal avalanche (proposal §9).
  React.useEffect(() => {
    if (!road || !profile) return;
    if (road.status.id === "noob") return;
    try {
      if (window.localStorage.getItem(statusSeenKey(profile.id))) return;
    } catch {
      return;
    }
    setShowSummary(true);
  }, [road, profile]);

  function dismissSummary() {
    if (profile) {
      try {
        window.localStorage.setItem(statusSeenKey(profile.id), "1");
      } catch {
        /* private mode: just hide it this session */
      }
    }
    setShowSummary(false);
  }

  const resumeLesson = React.useMemo(() => {
    if (!road?.resume) return null;
    for (const chapter of road.chapters) {
      const lesson = chapter.lessons.find((item) => item.slug === road.resume?.lessonSlug);
      if (lesson) return lesson;
    }
    return null;
  }, [road]);

  const chaptersDone = road?.chapters.filter((chapter) => chapter.state === "complete").length ?? 0;

  if (loading) return <LoadingState label="Loading your road…" />;
  if (error)
    return (
      <div className="mx-auto max-w-3xl">
        <ErrorState message={error} onRetry={() => void load()} />
      </div>
    );
  if (!road) return null;

  const resume = road.resume;

  return (
    <div className="mx-auto max-w-4xl pb-8">
      <PageHeading
        eyebrow="Your road"
        title="Road to Coding"
        icon={<SectionArt name="notebook" tone="bg-accent-sky-soft" />}
        description="Six chapters, one step at a time. Finish a lesson by doing its exercises."
      />

      <div className="mb-5 flex flex-wrap items-center gap-2" role="group" aria-label="Switch learning view">
        <Link
          to="/road"
          aria-current="page"
          className="focus-ring inline-flex min-h-12 items-center gap-2 rounded-full border-[3px] border-accent-coral bg-accent-coral px-5 text-[15px] font-extrabold text-[#1B1206]"
        >
          <MapIcon className="size-4" />
          The Road
        </Link>
        <Link
          to="/learn"
          className="focus-ring inline-flex min-h-12 items-center gap-2 rounded-full border-[3px] border-border bg-card px-5 text-[15px] font-extrabold text-muted-foreground transition-colors hover:border-accent-coral/40 hover:text-foreground"
        >
          <Sparkles className="size-4" />
          Pick a lesson
        </Link>
      </div>

      {showSummary ? (
        <section
          aria-label="Your current status"
          className="mb-5 flex flex-wrap items-center gap-4 rounded-3xl border-[3px] border-accent-sunshine/70 bg-accent-sunshine-soft p-5"
        >
          <RoadArt
            artKey={`status/${road.status.id}`}
            fallbackIcon={Trophy}
            fallbackAccent="sunshine"
            fallbackLabel={`${road.status.name} badge`}
            ratio="1 / 1"
            className="size-14 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <p className="text-lg font-extrabold">
              You're already a {road.status.name} — {chaptersDone} chapter{chaptersDone === 1 ? "" : "s"} done!
            </p>
            <p className="text-sm text-muted-foreground">Your old progress counts. Keep going where you left off.</p>
          </div>
          <Button variant="outline" onClick={dismissSummary}>
            Nice!
          </Button>
        </section>
      ) : null}

      <section
        aria-label="Road progress"
        className="rounded-3xl border-[3px] border-border bg-card p-5 shadow-[0_6px_0_hsl(var(--secondary))] sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="inline-flex items-center gap-2 text-lg font-extrabold">
            <RoadArt
              artKey={`status/${road.status.id}`}
              fallbackIcon={Trophy}
              fallbackAccent="sunshine"
              fallbackLabel={`${road.status.name} badge`}
              ratio="1 / 1"
              className="size-9 shrink-0"
            />
            {road.status.name}
          </p>
          <p className="text-sm font-bold text-muted-foreground">
            {road.progress.lessonsDone} of {road.progress.lessonsTotal} lessons · {road.progress.percent}%
          </p>
        </div>
        <Progress className="mt-3" value={road.progress.percent} aria-label="Road progress" />
        {road.nextStatus ? (
          <p className="mt-2 text-sm font-semibold text-muted-foreground">
            Next: <span className="font-extrabold text-foreground">{road.nextStatus.name}</span> —{" "}
            {road.nextStatus.lessonsAway} lesson{road.nextStatus.lessonsAway === 1 ? "" : "s"} away
          </p>
        ) : (
          <p className="mt-2 text-sm font-extrabold text-success">You finished the whole road!</p>
        )}
      </section>

      {resume && resumeLesson ? (
        <div className="sticky bottom-[74px] z-20 mt-4 md:static md:mt-5">
          <Link
            to={`/learn/${resume.lessonSlug}`}
            className="focus-ring flex min-h-14 items-center justify-between gap-3 rounded-3xl border-[3px] border-accent-coral bg-accent-coral px-5 py-3 text-[#1B1206] shadow-[0_6px_0_hsl(var(--primary-strong))] transition-transform hover:-translate-y-0.5"
          >
            <span className="min-w-0">
              <span className="block text-xs font-extrabold uppercase tracking-[0.14em] opacity-80">
                Continue: {resumeLesson.title}
              </span>
              <span className="block truncate text-lg font-extrabold">
                Lesson {resumeLesson.position} · {resume.stepTotal} in this chapter
              </span>
            </span>
            <ArrowRight className="size-6 shrink-0" />
          </Link>
        </div>
      ) : null}

      <div className="mt-6 space-y-5">
        {road.chapters.map((chapter) => {
          const Icon = chapterIcon(chapter.slug);
          return (
            <section
              key={chapter.slug}
              id={`chapter-${chapter.slug}`}
              aria-label={`Chapter ${chapter.order}: ${chapter.title}`}
              className={cn(
                "overflow-hidden rounded-3xl border-[3px] bg-card shadow-[0_6px_0_hsl(var(--secondary))]",
                chapter.state === "current" ? "border-accent-coral/70" : "border-border",
              )}
            >
              <div className="flex flex-wrap items-center gap-3 border-b border-border p-4 sm:p-5">
                <RoadArt
                  artKey={chapter.art}
                  fallbackIcon={Icon}
                  fallbackAccent={chapter.accent}
                  fallbackLabel={`${chapter.title}: ${chapter.themeLine}`}
                  fallbackCaption={`Chapter ${chapter.order}`}
                  ratio="3 / 1"
                  className="w-28 shrink-0 sm:w-36"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-extrabold tracking-tight">{chapter.title}</h2>
                    {chapterStateBadge(chapter.state)}
                  </div>
                  <p className="mt-0.5 text-sm font-semibold text-muted-foreground">{chapter.themeLine}</p>
                  <div className="mt-2 flex items-center gap-2">
                    <Progress value={chapter.progress.percent} className="max-w-[220px]" aria-label={`${chapter.title} progress`} />
                    <span className="text-xs font-bold text-muted-foreground">
                      {chapter.progress.done}/{chapter.progress.total}
                    </span>
                  </div>
                </div>
              </div>

              <ul className="space-y-1 p-2 sm:p-3">
                {chapter.lessons.map((lesson) => {
                  const locked = lesson.state === "locked";
                  return (
                    <li key={lesson.slug}>
                      <Link
                        to={`/learn/${lesson.slug}`}
                        className={cn(
                          "focus-ring flex min-h-14 items-center gap-3 rounded-2xl border-2 px-3 py-2 transition-colors",
                          lesson.state === "in-progress"
                            ? "border-accent-coral bg-accent-coral-soft"
                            : locked
                              ? "border-transparent hover:border-border hover:bg-secondary/60"
                              : "border-transparent hover:border-border hover:bg-secondary/60",
                          lesson.state === "mastered" && "opacity-90",
                        )}
                      >
                        <NodeIcon state={lesson.state} />
                        <span className="min-w-0 flex-1">
                          <span
                            className={cn(
                              "block truncate text-[16px] font-extrabold",
                              locked ? "text-muted-foreground" : "text-foreground",
                            )}
                          >
                            {lesson.position}. {lesson.title}
                          </span>
                          <span className="block truncate text-xs font-semibold text-muted-foreground">
                            {lesson.state === "locked"
                              ? `Finish ${lesson.unlockedBy?.title ?? "the lesson before"} to open`
                              : lesson.gateCount > 0
                                ? `${lesson.gatesPassed}/${lesson.gateCount} exercise${lesson.gateCount === 1 ? "" : "s"} passed`
                                : "Reading lesson"}
                          </span>
                        </span>
                        <span
                          className={cn(
                            "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wide",
                            lesson.state === "mastered"
                              ? "bg-success-soft text-success"
                              : lesson.state === "in-progress"
                                ? "bg-accent-coral/20 text-[hsl(var(--primary-strong))]"
                                : "bg-secondary text-muted-foreground",
                          )}
                        >
                          {stateWord(lesson.state)}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
