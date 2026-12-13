import * as React from "react";
import {
  BookOpen,
  CheckCircle2,
  Crown,
  Flame,
  FlaskConical,
  FolderOpen,
  Lock,
  Medal,
  Sparkles,
  Star,
  Swords,
  Trophy,
  Wand2,
} from "lucide-react";
import {
  api,
  type ActivityKind,
  type ScoreBadge,
  type ScorePlayer,
  type ScoreWindow,
  type Scoreboard,
  type Timeline,
} from "@/lib/api";
import { useProfile, tierLabel } from "@/contexts/ProfileProvider";
import { PageHeading } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { ReadAloud } from "@/components/ReadAloud";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { ArtIcon, Mascot } from "@/components/Art";
import { RoadArt } from "@/components/RoadArt";
import { cn } from "@/lib/utils";

const WINDOWS: { value: ScoreWindow; label: string; short: string }[] = [
  { value: "week", label: "This week", short: "This week" },
  { value: "month", label: "This month", short: "This month" },
  { value: "all", label: "All time", short: "All time" },
];

const KIND_META: Record<
  ActivityKind,
  { label: string; icon: React.ComponentType<{ className?: string }>; tone: string }
> = {
  lesson: { label: "Lesson", icon: BookOpen, tone: "bg-accent-sky-soft text-[hsl(var(--accent-sky))]" },
  challenge: { label: "Puzzle", icon: Swords, tone: "bg-accent-bubblegum-soft text-[hsl(var(--accent-bubblegum))]" },
  project: { label: "Project", icon: Wand2, tone: "bg-accent-grape-soft text-[hsl(var(--accent-grape))]" },
  version: { label: "Saved version", icon: FolderOpen, tone: "bg-accent-mint-soft text-[hsl(var(--accent-mint))]" },
  agent_test: { label: "Agent test", icon: FlaskConical, tone: "bg-accent-sunshine-soft text-[hsl(var(--accent-sunshine))]" },
  streak: { label: "Active day", icon: Flame, tone: "bg-accent-coral-soft text-[hsl(var(--accent-coral))]" },
  lesson_mastered: { label: "Lesson mastered", icon: CheckCircle2, tone: "bg-accent-mint-soft text-[hsl(var(--accent-mint))]" },
  chapter: { label: "Chapter complete", icon: Medal, tone: "bg-accent-sunshine-soft text-[hsl(var(--accent-sunshine))]" },
  road: { label: "Road complete", icon: Trophy, tone: "bg-accent-coral-soft text-[hsl(var(--accent-coral))]" },
};

const BADGE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  "first-lesson": BookOpen,
  "first-challenge": Swords,
  "first-project": Wand2,
  "first-test": FlaskConical,
  "streak-3": Flame,
  "streak-7": Flame,
  century: Star,
  champion: Crown,
};

function formatDay(day: string): string {
  const date = new Date(`${day}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return day;
  return date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}

function formatWeek(weekStart: string): string {
  return formatDay(weekStart);
}

function PointsRing({
  points,
  max,
  big,
}: {
  points: number;
  max: number;
  big: boolean;
}) {
  const size = big ? 150 : 128;
  const stroke = big ? 12 : 10;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const ratio = max > 0 ? Math.max(0, Math.min(points / max, 1)) : 0;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} aria-hidden>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="hsl(var(--border))"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="hsl(var(--accent-coral))"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - ratio)}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className={cn("font-extrabold leading-none", big ? "text-4xl" : "text-3xl")}>{points}</span>
        <span className="mt-1 text-xs font-bold uppercase tracking-widest text-muted-foreground">points</span>
      </div>
    </div>
  );
}

function WindowToggle({
  value,
  onChange,
  big,
}: {
  value: ScoreWindow;
  onChange: (next: ScoreWindow) => void;
  big: boolean;
}) {
  return (
    <div
      role="group"
      aria-label="Choose a time range"
      className="flex flex-wrap gap-2 rounded-2xl border-2 border-border bg-card p-1.5"
    >
      {WINDOWS.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          aria-pressed={value === option.value}
          className={cn(
            "focus-ring min-h-12 flex-1 whitespace-nowrap rounded-xl px-4 text-[15px] font-bold transition-colors",
            big && "text-[17px]",
            value === option.value
              ? "bg-accent-coral text-[#1B1206] shadow-[var(--shadow-button)] hover:shadow-[var(--shadow-button-hover)]"
              : "text-muted-foreground hover:bg-secondary hover:text-foreground",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function ChampionBanner({ champion, me }: { champion: NonNullable<Scoreboard["champion"]>; me: boolean }) {
  return (
    <section
      aria-label="Weekly champion"
      className="flex flex-wrap items-center gap-4 rounded-3xl border-[3px] border-accent-sunshine/60 bg-accent-sunshine-soft p-5 shadow-[0_6px_0_hsl(var(--accent-sunshine)/.35)] sm:p-6"
    >
      <span
        className="flex size-16 shrink-0 items-center justify-center rounded-full bg-card shadow-e1 ring-2 ring-accent-sunshine/60"
        aria-hidden
      >
        <ArtIcon name="medal" className="size-12" />
      </span>
      <div className="min-w-0 flex-1 basis-56">
        <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#5A3B00] dark:text-accent-sunshine">
          Last week&rsquo;s champion
        </p>
        <p className="text-xl font-extrabold leading-tight sm:text-2xl">
          {champion.name}
          {me ? " (you!)" : ""}
        </p>
        <p className="mt-1 text-sm font-semibold text-muted-foreground">
          {champion.points} points in the week of {formatWeek(champion.weekStart)}. Week resets Monday.
        </p>
      </div>
      <Badge variant="sunshine">
        <Crown className="size-4" />
        Crown
      </Badge>
    </section>
  );
}

function Podium({ players, big }: { players: ScorePlayer[]; big: boolean }) {
  const [first, second, third] = players;
  const order = [second, first, third];
  const heights = ["h-20 sm:h-24", "h-28 sm:h-36", "h-16 sm:h-20"];
  return (
    <div className="grid grid-cols-3 items-end gap-2 sm:gap-4" aria-label="Top three players">
      {order.map((player, index) => {
        if (!player) return <div key={`empty-${index}`} />;
        const place = index === 0 ? 2 : index === 1 ? 1 : 3;
        const medal = place === 1 ? "🥇" : place === 2 ? "🥈" : "🥉";
        return (
          <div key={player.profileId} className="flex min-w-0 flex-col items-center text-center">
            <span
              className={cn(
                "mb-2 flex items-center justify-center rounded-full bg-secondary",
                big ? "size-16 text-3xl" : "size-14 text-2xl",
                player.isMe && "ring-4 ring-accent-coral",
              )}
              aria-hidden
            >
              {player.avatar}
            </span>
            <p className={cn("w-full truncate font-extrabold", big ? "text-lg" : "text-base")}>
              {player.name}
              {player.isMe ? " (you)" : ""}
            </p>
            <p className="text-sm font-bold text-muted-foreground">{player.points} pts</p>
            <Badge variant="secondary" className="mt-1">
              {player.status.name}
            </Badge>
            <div
              className={cn(
                "mt-2 flex w-full items-start justify-center rounded-t-2xl border-2 border-b-0 border-border pt-2",
                heights[index],
                place === 1
                  ? "bg-accent-sunshine-soft"
                  : place === 2
                    ? "bg-accent-sky-soft"
                    : "bg-accent-coral-soft",
              )}
            >
              <span className="text-xl" aria-hidden>
                {medal}
              </span>
              <span className="sr-only">Place {place}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function LeaderRow({ player, big }: { player: ScorePlayer; big: boolean }) {
  return (
    <li
      className={cn(
        "flex items-center gap-3 rounded-2xl border-2 px-3 py-2.5",
        player.isMe
          ? "border-accent-coral bg-accent-coral-soft"
          : "border-border bg-card",
        big && "py-3.5",
      )}
    >
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-extrabold",
          big && "size-11 text-base",
        )}
        aria-hidden
      >
        {player.rank}
      </span>
      <span className={cn("shrink-0 rounded-full bg-accent-grape-soft", big ? "size-12" : "size-10")} aria-hidden>
        <span className="flex h-full w-full items-center justify-center text-xl">{player.avatar}</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn("block truncate font-extrabold", big ? "text-lg" : "text-base")}>
          {player.name}
          {player.isMe ? " (you)" : ""}
        </span>
        <span className="block text-xs font-bold text-muted-foreground">
          {tierLabel(player.tier)}
          {player.streakDays > 0 ? ` · ${player.streakDays}-day streak` : ""}
        </span>
        <Badge variant="secondary" className="mt-1">
          {player.status.name}
        </Badge>
      </span>
      <span className={cn("shrink-0 text-right font-extrabold", big ? "text-xl" : "text-lg")}>
        {player.points}
        <span className="ml-1 text-xs font-bold text-muted-foreground">pts</span>
      </span>
    </li>
  );
}

function TimelineSection({
  timeline,
  big,
  title,
}: {
  timeline: Timeline;
  big: boolean;
  title: string;
}) {
  const [expanded, setExpanded] = React.useState(false);
  const limit = expanded ? timeline.days.length : big ? 4 : 7;
  const days = timeline.days.slice(0, limit);

  return (
    <section aria-label="Timeline" className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-2xl font-extrabold tracking-tight">{title}</h2>
        <ReadAloud text={`${title}. ${timeline.totals.points} points, ${timeline.totals.activeDays} active days.`} compact />
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {[
          { label: "Points", value: timeline.totals.points, tone: "bg-accent-coral-soft" },
          { label: "Lessons", value: timeline.totals.lessons, tone: "bg-accent-sky-soft" },
          { label: "Puzzles", value: timeline.totals.challenges, tone: "bg-accent-bubblegum-soft" },
          { label: "Projects", value: timeline.totals.projects, tone: "bg-accent-grape-soft" },
          { label: "Active days", value: timeline.totals.activeDays, tone: "bg-accent-sunshine-soft" },
        ].map((item) => (
          <div key={item.label} className={cn("rounded-2xl border-2 border-border p-3", item.tone)}>
            <p className={cn("font-extrabold leading-none", big ? "text-3xl" : "text-2xl")}>{item.value}</p>
            <p className="mt-1 text-xs font-bold text-muted-foreground">{item.label}</p>
          </div>
        ))}
      </div>

      {timeline.days.length === 0 ? (
        <EmptyState
          title="No points yet this window"
          message="Finish a lesson or pass a puzzle and your story will show up here."
        />
      ) : (
        <>
          <ol className="space-y-3">
            {days.map((day) => (
              <li key={day.date} className="rounded-2xl border-2 border-border bg-card p-3 sm:p-4">
                <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-sm font-extrabold uppercase tracking-wide text-muted-foreground">
                    {formatDay(day.date)}
                  </h3>
                  <p className="text-sm font-extrabold text-primary">+{day.total} pts</p>
                </div>
                <ul className="space-y-1.5">
                  {day.events.map((event) => {
                    const meta = KIND_META[event.kind];
                    const Icon = meta.icon;
                    return (
                      <li
                        key={`${event.kind}-${event.slug}-${event.at}`}
                        className="flex items-center gap-3 rounded-xl bg-secondary/50 px-2.5 py-2"
                      >
                        <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", meta.tone)}>
                          <Icon className="size-5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className={cn("block truncate font-bold", big ? "text-[17px]" : "text-[15px]")}>
                            {event.title}
                          </span>
                          <span className="block text-xs font-semibold text-muted-foreground">{meta.label}</span>
                        </span>
                        <span className="shrink-0 text-sm font-extrabold text-success">+{event.points}</span>
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ol>
          {timeline.days.length > limit ? (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="focus-ring min-h-12 w-full rounded-2xl border-2 border-border bg-card px-4 font-bold text-muted-foreground hover:text-foreground"
            >
              Show {timeline.days.length - limit} more day{timeline.days.length - limit === 1 ? "" : "s"}
            </button>
          ) : null}
        </>
      )}
    </section>
  );
}

function BadgeShelf({
  badges,
  nextId,
  progress,
  target,
  big,
}: {
  badges: ScoreBadge[];
  nextId: string | null;
  progress: number;
  target: number;
  big: boolean;
}) {
  const earned = badges.filter((badge) => badge.earnedAt).length;
  return (
    <section aria-label="Badge shelf" className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <ArtIcon name="gem" className="size-8" />
        <h2 className="text-2xl font-extrabold tracking-tight">Badge shelf</h2>
        <Badge variant="mint">
          <Medal className="size-4" />
          {earned} of {badges.length}
        </Badge>
        <ReadAloud text={`Badge shelf. You have earned ${earned} of ${badges.length} badges.`} compact />
      </div>

      <ul className={cn("grid gap-3", big ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-4")}>
        {badges.map((badge) => {
          const Icon = BADGE_ICONS[badge.id] ?? Trophy;
          const isEarned = Boolean(badge.earnedAt);
          const isNext = badge.id === nextId;
          return (
            <li
              key={badge.id}
              className={cn(
                "flex flex-col gap-2 rounded-2xl border-2 p-4",
                isEarned
                  ? "border-accent-sunshine/60 bg-accent-sunshine-soft"
                  : "border-dashed border-border bg-card",
              )}
            >
              <span
                className={cn(
                  "flex items-center justify-center rounded-xl",
                  big ? "size-14" : "size-12",
                  isEarned ? "bg-accent-sunshine text-[#5A3B00]" : "bg-secondary text-muted-foreground",
                )}
                aria-hidden
              >
                {isEarned ? <Icon className="size-7" /> : <Lock className="size-6" />}
              </span>
              <span className={cn("font-extrabold leading-tight", big ? "text-lg" : "text-base")}>
                {badge.label}
              </span>
              <span className="text-sm text-muted-foreground">{badge.description}</span>
              {isEarned ? (
                <span className="mt-auto inline-flex items-center gap-1 text-xs font-bold text-success">
                  <CheckCircle2 className="size-4" />
                  Earned
                </span>
              ) : isNext ? (
                <span className="mt-auto text-xs font-bold text-muted-foreground">
                  Next: {progress} of {Math.max(target, 1)}
                </span>
              ) : (
                <span className="mt-auto text-xs font-bold text-muted-foreground">Locked</span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Celebration({ name }: { name: string }) {
  const pieces = Array.from({ length: 24 }, (_, index) => index);
  return (
    <div
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
      role="status"
      aria-live="polite"
    >
      <div className="confetti-layer" aria-hidden>
        {pieces.map((piece) => (
          <span
            key={piece}
            className="confetti-piece"
            style={{
              left: `${(piece * 37) % 100}%`,
              animationDelay: `${(piece % 8) * 90}ms`,
              background: ["#FF7A45", "#FFC53D", "#3DDC97", "#4CC9F0", "#7C5CFF", "#FF5CA8"][piece % 6],
            }}
          />
        ))}
      </div>
      <div className="absolute inset-x-4 bottom-6 mx-auto flex max-w-md items-center gap-3 rounded-3xl border-[3px] border-accent-sunshine bg-card p-4 shadow-e3">
        <Mascot mood="happy" className="size-16 shrink-0" />
        <div>
          <p className="text-lg font-extrabold">You made it to number one!</p>
          <p className="text-sm text-muted-foreground">{name}, the whole family can see your trophy glow.</p>
        </div>
      </div>
    </div>
  );
}

export function ScoreboardPage() {
  const { profile, big } = useProfile();
  const [range, setRange] = React.useState<ScoreWindow>("week");
  const [board, setBoard] = React.useState<Scoreboard | null>(null);
  const [timeline, setTimeline] = React.useState<Timeline | null>(null);
  const [badges, setBadges] = React.useState<ScoreBadge[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [celebrate, setCelebrate] = React.useState(false);

  const load = React.useCallback(
    async (nextWindow: ScoreWindow) => {
      setLoading(true);
      setError(null);
      try {
        const [nextBoard, nextTimeline, nextBadges] = await Promise.all([
          api.scoreboard(nextWindow),
          api.scoreboardTimeline(nextWindow),
          api.scoreboardBadges(),
        ]);
        setBoard(nextBoard);
        setTimeline(nextTimeline);
        setBadges(nextBadges);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not load the trophies.");
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  React.useEffect(() => {
    void load(range);
  }, [load, range]);

  // Celebrate reaching the top once per player per week, never as a loss warning.
  React.useEffect(() => {
    if (!board || !profile || range !== "week") return;
    if (!board.leaderboardEnabled) return;
    if (board.me.rank !== 1 || board.players.length < 2) return;
    // A 0-point tie is not a win, and a shared first place is not "number one".
    if (board.me.points <= 0) return;
    if (board.players.filter((player) => player.points === board.me.points).length !== 1) return;
    const key = `kidlab.celebrated.${board.champion?.weekStart ?? board.startsAt}.${profile.id}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      /* storage unavailable: celebrate anyway */
    }
    setCelebrate(true);
    const timer = window.setTimeout(() => setCelebrate(false), 3200);
    return () => window.clearTimeout(timer);
  }, [board, profile, range]);

  if (!profile) return null;

  const windowLabel = WINDOWS.find((option) => option.value === range)?.short ?? "This week";
  const visiblePlayers = React.useMemo(() => {
    if (!board) return [];
    if (!big || !board.leaderboardEnabled) return board.players;
    // Explorer sees the podium plus their own row, not a long list.
    const top = board.players.slice(0, 3);
    if (top.some((player) => player.isMe)) return top;
    const me = board.players.find((player) => player.isMe);
    return me ? [...top, me] : top;
  }, [board, big]);

  const gapToNext = React.useMemo(() => {
    if (!board || !board.leaderboardEnabled) return null;
    const index = board.players.findIndex((player) => player.isMe);
    if (index <= 0) return null;
    const ahead = board.players[index - 1];
    const gap = ahead.points - board.me.points;
    if (gap <= 0) return { name: ahead.name, gap: 0 };
    return { name: ahead.name, gap };
  }, [board]);

  const maxPoints = board ? Math.max(1, ...board.players.map((player) => player.points)) : 1;
  const podium = board ? board.players.slice(0, 3) : [];
  // Only show elevated places when the ranks are genuinely 1, 2, 3 — a 0-0 tie
  // is shown as a plain list instead of pretending one player is second.
  const showPodium =
    podium.length >= 2 &&
    podium[0].rank === 1 &&
    new Set(podium.map((player) => player.rank)).size === podium.length;

  return (
    <div className="mx-auto max-w-6xl space-y-7">
      {celebrate && board ? <Celebration name={board.me.name} /> : null}

      <PageHeading
        eyebrow="Your trophy shelf"
        title="Trophies"
        description="Every lesson, puzzle, project and saved change earns points. Grown-ups can turn the family board off, and your own score always stays here."
      />

      <WindowToggle value={range} onChange={setRange} big={big} />

      {loading ? (
        <LoadingState label="Counting up your points…" />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load(range)} />
      ) : !board || !timeline ? (
        <EmptyState title="No trophies yet" message="Finish something to start your shelf." />
      ) : (
        <>
          <section
            aria-label="Your score"
            className="grid gap-5 rounded-3xl border-[3px] border-accent-coral/40 bg-card p-5 shadow-[0_6px_0_hsl(var(--accent-coral-soft))] sm:p-6 lg:grid-cols-[auto_1fr]"
          >
            <PointsRing points={board.me.points} max={maxPoints} big={big} />
            <div className="min-w-0 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className={cn("font-extrabold tracking-tight", big ? "text-3xl" : "text-2xl")}>
                  {board.me.avatar} {board.me.name}
                </h2>
                <Badge variant="grape">{tierLabel(board.me.tier)}</Badge>
                <ReadAloud
                  text={`${board.me.name}, you have ${board.me.points} points. You are number ${board.me.rank}.`}
                  compact
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <span className="inline-flex min-h-12 items-center gap-2 rounded-2xl border-2 border-accent-sunshine/60 bg-accent-sunshine-soft px-3 font-extrabold">
                  <Trophy className="size-5 text-[#5A3B00] dark:text-accent-sunshine" />
                  Rank #{board.me.rank}
                </span>
                <span className="inline-flex min-h-12 items-center gap-2 rounded-2xl border-2 border-accent-coral/40 bg-accent-coral-soft px-3 font-extrabold">
                  <Flame className="size-5 text-[hsl(var(--accent-coral))]" />
                  {board.me.streakDays} day{board.me.streakDays === 1 ? "" : "s"} in a row
                </span>
                <span className="inline-flex min-h-12 items-center gap-2 rounded-2xl border-2 border-border bg-secondary px-3 font-extrabold">
                  <Sparkles className="size-5 text-primary" />
                  {windowLabel}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3 rounded-2xl border-2 border-accent-grape/30 bg-accent-grape-soft p-3">
                <RoadArt
                  artKey={`status/${board.me.status.id}`}
                  fallbackIcon={Sparkles}
                  fallbackAccent="grape"
                  fallbackLabel={`${board.me.status.name} badge`}
                  ratio="1 / 1"
                  className="size-14 shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-xs font-extrabold uppercase tracking-widest text-muted-foreground">
                    Your status
                  </p>
                  <p className="text-lg font-extrabold">{board.me.status.name}</p>
                  <p className="text-sm text-muted-foreground">{board.me.status.meaning}</p>
                </div>
              </div>
              {gapToNext ? (
                <p className="text-[17px] font-semibold text-muted-foreground">
                  {gapToNext.gap > 0
                    ? `${gapToNext.gap} point${gapToNext.gap === 1 ? "" : "s"} to catch ${gapToNext.name}.`
                    : `You are tied with ${gapToNext.name}. Keep going!`}
                </p>
              ) : board.leaderboardEnabled && board.me.rank === 1 ? (
                <p className="text-[17px] font-semibold text-muted-foreground">
                  You are top of the board. Nice work!
                </p>
              ) : null}
              {!board.leaderboardEnabled ? (
                <p className="rounded-xl bg-secondary p-3 text-sm font-semibold text-muted-foreground">
                  The family leaderboard is off right now. You can still see your own score and badges.
                </p>
              ) : null}
            </div>
          </section>

          {board.champion ? (
            <ChampionBanner
              champion={board.champion}
              me={board.champion.profileId === board.me.profileId}
            />
          ) : null}

          <section aria-label="Family leaderboard" className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-2xl font-extrabold tracking-tight">Family board</h2>
              <ReadAloud
                text={`Family board. ${board.players
                  .map((player) => `${player.name} has ${player.points} points`)
                  .join(". ")}.`}
                compact
              />
            </div>

            {!board.leaderboardEnabled ? (
              <EmptyState
                title="The family board is off"
                message="A grown-up turned off comparing scores. Your own points and badges are still yours."
              />
            ) : board.players.length < 2 ? (
              <EmptyState
                title="It is just you for now"
                message="Invite a brother or sister to play, or keep collecting points for yourself."
              />
            ) : (
              <>
                {showPodium ? <Podium players={podium} big={big} /> : null}
                <ul className="space-y-2">
                  {visiblePlayers.map((player) => (
                    <LeaderRow key={player.profileId} player={player} big={big} />
                  ))}
                </ul>
              </>
            )}
            <p className="text-sm font-semibold text-muted-foreground">
              The week starts fresh every Monday. Points never go down.
            </p>
          </section>

          <TimelineSection timeline={timeline} big={big} title="Your story" />

          <BadgeShelf
            badges={badges}
            nextId={board.me.nextBadge?.id ?? null}
            progress={board.me.nextBadge?.progress ?? 0}
            target={board.me.nextBadge?.target ?? 1}
            big={big}
          />
        </>
      )}
    </div>
  );
}
