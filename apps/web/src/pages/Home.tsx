import * as React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, Clock, Flame, Play, Sparkles, Swords, Trophy, Wand2 } from "lucide-react";
import {
  api,
  type ChallengeSummary,
  type Lesson,
  type ProjectSummary,
  type Scoreboard,
} from "@/lib/api";
import { useProfile } from "@/contexts/ProfileProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/Progress";
import { ArtIcon, useTierBackground } from "@/components/Art";
import { ReadAloud } from "@/components/ReadAloud";
import { templateLabel } from "@/lib/templates";
import { formatRelative } from "@/lib/utils";

const DESTINATIONS = [
  {
    to: "/learn",
    title: "Learn",
    description: "Short lessons with pictures and real code.",
    icon: BookOpen,
    tone: "bg-accent-sky-soft text-[hsl(var(--accent-sky))]",
    meta: "Lessons & videos",
  },
  {
    to: "/challenges",
    title: "Play",
    description: "Puzzles and challenges. Clues when you need them.",
    icon: Swords,
    tone: "bg-accent-bubblegum-soft text-[hsl(var(--accent-bubblegum))]",
    meta: "Challenges & puzzles",
  },
  {
    to: "/studio",
    title: "Make",
    description: "Build a game, a story or a chatbot in the Studio.",
    icon: Wand2,
    tone: "bg-accent-grape-soft text-[hsl(var(--accent-grape))]",
    meta: "Starters & projects",
  },
];

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function HomePage() {
  const { profile } = useProfile();
  const [recent, setRecent] = React.useState<ProjectSummary | null>(null);
  const [board, setBoard] = React.useState<Scoreboard | null>(null);
  /** The lesson the learner is on, with the next step of its path. */
  const [path, setPath] = React.useState<{
    lesson: Lesson;
    mission: ChallengeSummary | null;
    isNew: boolean;
  } | null>(null);
  const heroImage = useTierBackground(profile?.tier ?? "explorer");

  React.useEffect(() => {
    let cancelled = false;
    if (!profile) return;
    api
      .scoreboard("week")
      .then((next) => {
        if (!cancelled) setBoard(next);
      })
      .catch(() => {
        /* the home page still works without a trophy teaser */
      });
    return () => {
      cancelled = true;
    };
  }, [profile]);

  React.useEffect(() => {
    let cancelled = false;
    if (!profile) return;
    Promise.all([
      api.listLessons(),
      api.getProgress(),
      api.listChallenges().catch(() => [] as ChallengeSummary[]),
    ])
      .then(([lessons, progress, challenges]) => {
        if (cancelled) return;
        const ordered = [...lessons].sort((a, b) => a.order - b.order);
        if (ordered.length === 0) return;
        const opened = new Set(progress.lessons);
        // The current lesson is the first one not opened yet; if every lesson is
        // open, the last one is still the most useful next step.
        const next = ordered.find((lesson) => !opened.has(lesson.slug)) ?? ordered[ordered.length - 1];
        const missionSlug = next.challengeSlugs?.[0];
        setPath({
          lesson: next,
          mission: challenges.find((challenge) => challenge.slug === missionSlug) ?? null,
          isNew: !opened.has(next.slug),
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [profile]);

  React.useEffect(() => {
    let cancelled = false;
    if (!profile) return;
    api
      .listProjects(profile.id)
      .then((projects) => {
        if (cancelled) return;
        const newest = [...projects].sort(
          (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
        )[0];
        setRecent(newest ?? null);
      })
      .catch(() => {
        /* the home page still works without a resume card */
      });
    return () => {
      cancelled = true;
    };
  }, [profile]);

  if (!profile) return null;

  const limit = Math.max(profile.dailyAiLimit, 0);
  const used = Math.max(profile.aiUsedToday, 0);
  const remaining = Math.max(limit - used, 0);
  const ratio = limit > 0 ? Math.min(used / limit, 1) : 0;
  const atLimit = limit > 0 && remaining === 0;
  const greetingText = `${greeting()}, ${profile.name}! What do you want to make today?`;
  const gapToNext = board?.leaderboardEnabled
    ? (() => {
        const index = board.players.findIndex((player) => player.isMe);
        if (index <= 0) return null;
        const ahead = board.players[index - 1];
        return { name: ahead.name, gap: Math.max(ahead.points - board.me.points, 0) };
      })()
    : null;

  return (
    <div className="space-y-7">
      <section
        aria-label="Your room"
        className="relative isolate overflow-hidden rounded-3xl border-[3px] border-border bg-card shadow-[0_6px_0_hsl(var(--secondary))]"
      >
        {/* Own strip on phones; from sm up the room sits behind the greeting card. */}
        <div className="relative h-36 w-full sm:absolute sm:inset-0 sm:h-full">
          <img
            src={heroImage}
            alt=""
            aria-hidden
            loading="lazy"
            decoding="async"
            draggable={false}
            className="size-full object-cover"
            style={{ objectPosition: "center 45%" }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-background/55 via-background/10 to-transparent sm:hidden" />
          <div className="absolute inset-0 hidden bg-gradient-to-r from-background/95 via-background/60 to-background/10 dark:from-background/95 dark:via-background/75 dark:to-background/35 sm:block" />
        </div>
        <div className="relative p-4 sm:flex sm:min-h-[264px] sm:items-end sm:gap-4 sm:p-6">
          <div className="w-full max-w-xl rounded-2xl border-2 border-border bg-card p-5 shadow-e1 sm:p-6">
            <p className="inline-flex items-center gap-2 rounded-full border-2 border-accent-mint/40 bg-accent-mint-soft px-3 py-1 text-xs font-extrabold uppercase tracking-[0.12em] text-[#0B4A30] dark:text-accent-mint">
              <Sparkles className="size-3.5" />
              Your home base
            </p>
            <h1 className="mt-3 text-balance text-2xl font-extrabold tracking-tight sm:text-3xl">
              {greeting()}, {profile.name}! 👋
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <p className="text-[17px] text-muted-foreground">What do you want to make today?</p>
              <ReadAloud text={greetingText} compact />
            </div>
          </div>
        </div>
      </section>

      {path ? (
        <section aria-label="Continue your path">
          <div className="flex flex-wrap items-center gap-4 rounded-3xl border-[3px] border-accent-sky/50 bg-accent-sky-soft p-5 shadow-[0_6px_0_hsl(var(--accent-sky)/.3)] sm:p-6">
            <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-card ring-2 ring-accent-sky/50">
              <BookOpen className="size-7 text-[hsl(var(--accent-sky))]" aria-hidden />
            </span>
            <div className="min-w-0 flex-1 basis-56">
              <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#0B3A55] dark:text-accent-sky">
                {path.isNew ? "Continue your path" : "Your path"}
              </p>
              <p className="block truncate text-xl font-extrabold leading-tight tracking-tight">
                {path.lesson.title}
              </p>
              <p className="mt-1 text-sm font-semibold text-muted-foreground">
                {path.lesson.challengeSlugs?.length
                  ? `${path.lesson.challengeSlugs.length} mission${path.lesson.challengeSlugs.length === 1 ? "" : "s"} · then a Make project`
                  : "A Make project is waiting in Studio"}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild>
                <Link to={`/learn/${path.lesson.slug}`}>
                  Lesson
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
              {path.lesson.challengeSlugs?.[0] ? (
                <Button asChild variant="outline">
                  <Link to={`/challenges/${path.lesson.challengeSlugs[0]}`}>
                    {path.mission ? `Play: ${path.mission.title}` : "Play the mission"}
                  </Link>
                </Button>
              ) : null}
            </div>
          </div>
        </section>
      ) : null}

      {board ? (
        <Link
          to="/scoreboard"
          className="focus-ring group flex flex-wrap items-center gap-4 rounded-3xl border-[3px] border-accent-sunshine/60 bg-accent-sunshine-soft p-5 shadow-[0_6px_0_hsl(var(--accent-sunshine)/.35)] transition-transform hover:-translate-y-0.5 sm:p-6"
        >
          <span
            className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-card ring-2 ring-accent-sunshine/60"
            aria-hidden
          >
            <ArtIcon name="medal" className="size-12" />
          </span>
          <span className="min-w-0 flex-1 basis-48">
            <span className="block text-xs font-extrabold uppercase tracking-[0.14em] text-[#5A3B00] dark:text-accent-sunshine">
              Trophies
            </span>
            <span className="block text-xl font-extrabold leading-tight tracking-tight sm:text-2xl">
              {board.me.points} point{board.me.points === 1 ? "" : "s"} · #{board.me.rank}
            </span>
            <span className="mt-1 flex flex-wrap items-center gap-2 text-sm font-semibold text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Flame className="size-4 text-[hsl(var(--accent-coral))]" />
                {board.me.streakDays}-day streak
              </span>
              {gapToNext ? (
                <>
                  <span aria-hidden>·</span>
                  <span>
                    {gapToNext.gap > 0
                      ? `${gapToNext.gap} points to catch ${gapToNext.name}`
                      : `tied with ${gapToNext.name}`}
                  </span>
                </>
              ) : null}
            </span>
          </span>
          <span className="inline-flex min-h-12 w-full items-center justify-center rounded-2xl border-2 border-accent-sunshine/70 bg-card px-6 text-[17px] font-extrabold text-[#5A3B00] dark:text-accent-sunshine sm:w-auto">
            <Trophy className="mr-2 size-5" />
            See trophies
            <ArrowRight className="ml-2 size-5 transition-transform group-hover:translate-x-1" />
          </span>
        </Link>
      ) : null}

      {recent ? (
        <Link
          to={`/studio/${recent.id}`}
          className="focus-ring group flex flex-wrap items-center gap-4 rounded-3xl border-[3px] border-accent-coral/40 bg-card p-5 shadow-[0_6px_0_hsl(var(--accent-coral-soft))] transition-transform hover:-translate-y-0.5 sm:p-6"
        >
          <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-accent-coral text-3xl" aria-hidden>
            🕹️
          </span>
          <span className="min-w-0 flex-1 basis-48">
            <span className="block text-xs font-extrabold uppercase tracking-[0.14em] text-[hsl(var(--primary-strong))]">
              Keep building
            </span>
            <span className="block text-xl font-extrabold leading-tight tracking-tight sm:text-2xl">
              {recent.title}
            </span>
            <span className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              {templateLabel(recent.template)}
              <span aria-hidden>·</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3.5" />
                saved {formatRelative(recent.updatedAt)}
              </span>
            </span>
          </span>
          <span className="inline-flex min-h-12 w-full items-center justify-center rounded-2xl border-2 border-accent-coral/40 bg-card px-6 text-[17px] font-extrabold text-[hsl(var(--primary-strong))] sm:w-auto">
            Open
            <ArrowRight className="ml-2 size-5" />
          </span>
        </Link>
      ) : null}

      <section aria-label="Things to do" className="grid gap-4 md:grid-cols-3">
        {DESTINATIONS.map((destination) => (
          <Link
            key={destination.to}
            to={destination.to}
            className="focus-ring group flex min-h-[200px] flex-col gap-3 rounded-3xl border-[3px] border-border bg-card p-6 shadow-[0_6px_0_hsl(var(--secondary))] transition-all hover:-translate-y-1 hover:border-accent-coral/30 hover:shadow-e2"
          >
            <span className={`flex size-16 items-center justify-center rounded-2xl ${destination.tone}`}>
              <destination.icon className="size-8" />
            </span>
            <span className="min-w-0">
              <span className="block text-2xl font-extrabold tracking-tight">{destination.title}</span>
              <span className="mt-1 block text-[15px] leading-snug text-muted-foreground">
                {destination.description}
              </span>
            </span>
            <span className="mt-auto inline-flex items-center gap-2 text-sm font-extrabold text-primary">
              {destination.meta}
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
            </span>
          </Link>
        ))}
      </section>

      <section
        aria-label="Daily hints"
        className="flex flex-wrap items-center gap-4 rounded-3xl border-[3px] border-border bg-card p-5 shadow-[0_6px_0_hsl(var(--secondary))] sm:p-6"
      >
        <span
          className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-card ring-2 ring-accent-sunshine/50"
          aria-hidden
        >
          <ArtIcon name="lightbulb" className="size-10" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-extrabold">Hints left today</h2>
            {atLimit ? (
              <Badge variant="sunshine">Back tomorrow</Badge>
            ) : (
              <Badge variant="mint">{remaining} left</Badge>
            )}
          </div>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Ask Byte when you are stuck. Hints reset tomorrow.
          </p>
          <Progress
            value={Math.round(ratio * 100)}
            className="mt-3 w-full max-w-sm"
            aria-label="Daily hints used"
          />
        </div>
        <div className="text-right">
          <p className="text-2xl font-extrabold leading-none">
            {remaining}
            <span className="block pt-1 text-xs font-bold text-muted-foreground">of {limit} left</span>
          </p>
        </div>
      </section>

      <p className="flex items-center justify-center gap-2 text-center text-sm text-muted-foreground">
        <Play className="size-4" />
        Tip: open a lesson, then press “Try This Now” to make it yours.
      </p>
    </div>
  );
}
