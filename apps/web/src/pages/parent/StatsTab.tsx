import type { ComponentType } from "react";
import {
  Bot,
  BookOpen,
  Crown,
  FolderOpen,
  RefreshCw,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Wand2,
} from "lucide-react";
import type { FamilyStats, LeaderboardRow } from "@/lib/api";
import { tierLabel } from "@/contexts/ProfileProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { cn, formatRelative } from "@/lib/utils";

function Tile({
  label,
  value,
  hint,
  tone,
  icon: Icon,
}: {
  label: string;
  value: string | number;
  hint?: string;
  tone: string;
  icon: ComponentType<{ className?: string }>;
}) {
  return (
    <div className={cn("rounded-2xl border-2 border-border p-3", tone)}>
      <Icon className="size-5 text-muted-foreground" />
      <p className="mt-2 text-2xl font-extrabold leading-none">{value}</p>
      <p className="mt-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">{label}</p>
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function BoardList({
  title,
  rows,
  empty,
}: {
  title: string;
  rows: LeaderboardRow[];
  empty: string;
}) {
  return (
    <section className="rounded-2xl border-2 border-border bg-card p-4">
      <h3 className="flex items-center gap-2 font-extrabold">
        <Trophy className="size-5 text-[hsl(var(--accent-sunshine))]" />
        {title}
      </h3>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ol className="mt-3 space-y-1.5">
          {rows.map((row) => (
            <li
              key={row.profileId}
              className="flex items-center gap-2 rounded-xl bg-secondary/50 px-2.5 py-2"
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-card text-xs font-extrabold">
                {row.rank}
              </span>
              <span className="text-lg" aria-hidden>
                {row.avatar}
              </span>
              <span className="min-w-0 flex-1 truncate text-sm font-bold">{row.name}</span>
              <Badge variant={row.tier === "explorer" ? "accent" : "default"} className="hidden sm:inline-flex">
                {tierLabel(row.tier)}
              </Badge>
              <span className="shrink-0 text-sm font-extrabold">
                {row.points}
                <span className="ml-1 text-xs font-bold text-muted-foreground">pts</span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export function StatsTab({
  stats,
  loading,
  error,
  onRetry,
}: {
  stats: FamilyStats | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  if (loading) return <LoadingState label="Adding up the family stats…" />;
  if (error) return <ErrorState message={error} onRetry={onRetry} />;
  if (!stats) return <EmptyState title="No stats yet" message="Once the family starts using KidLab, numbers appear here." />;

  const { usage, counts, leaderboard } = stats;

  return (
    <div className="space-y-5">
      <section aria-label="Usage statistics" className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-extrabold tracking-tight">Usage at a glance</h2>
          <Badge variant="secondary">updated {formatRelative(stats.generatedAt)}</Badge>
          <Button variant="ghost" size="sm" className="ml-auto min-h-11" onClick={onRetry}>
            <RefreshCw className="size-4" />
            Refresh
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
          <Tile
            label="AI helps today"
            value={usage.aiToday}
            hint={`${usage.aiLast7Days} this week`}
            tone="bg-accent-sky-soft"
            icon={Bot}
          />
          <Tile
            label="AI helps all time"
            value={usage.aiTotal}
            hint={`${usage.mentorLlm} model · ${usage.mentorOffline} offline`}
            tone="bg-accent-grape-soft"
            icon={Sparkles}
          />
          <Tile
            label="Lessons finished"
            value={usage.lessonsCompleted}
            hint={`${counts.lessons} in the curriculum`}
            tone="bg-accent-mint-soft"
            icon={BookOpen}
          />
          <Tile
            label="Challenges passed"
            value={usage.challengesPassed}
            hint={`${counts.challenges} available`}
            tone="bg-accent-bubblegum-soft"
            icon={Swords}
          />
          <Tile
            label="Projects made"
            value={usage.projectsCreated}
            tone="bg-accent-coral-soft"
            icon={Wand2}
          />
          <Tile
            label="Points this week"
            value={usage.pointsWeek}
            hint={`${usage.pointsAllTime} all time`}
            tone="bg-accent-sunshine-soft"
            icon={Trophy}
          />
          <Tile
            label="Active learners (7 days)"
            value={usage.activeLearners7Days}
            hint={`${usage.activeLearners30Days} in 30 days`}
            tone="bg-accent-sky-soft"
            icon={Users}
          />
          <Tile
            label="Pending invites"
            value={counts.pendingInvites}
            hint={`${counts.learners} learner profiles`}
            tone="bg-accent-grape-soft"
            icon={FolderOpen}
          />
        </div>
      </section>

      <section aria-label="Leaderboard highlights" className="space-y-3">
        <h2 className="text-xl font-extrabold tracking-tight">Leaderboard highlights</h2>
        {leaderboard.champion ? (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border-2 border-accent-sunshine/60 bg-accent-sunshine-soft p-4">
            <span className="flex size-12 items-center justify-center rounded-xl bg-accent-sunshine text-2xl" aria-hidden>
              👑
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-extrabold uppercase tracking-[0.12em] text-[#5A3B00] dark:text-accent-sunshine">
                Last week's champion
              </p>
              <p className="text-lg font-extrabold">
                {leaderboard.champion.name} · {leaderboard.champion.points} points
              </p>
            </div>
            <Badge variant="sunshine">
              <Crown className="size-4" />
              {leaderboard.champion.weekStart}
            </Badge>
          </div>
        ) : (
          <p className="rounded-2xl border-2 border-dashed border-border bg-card p-4 text-sm text-muted-foreground">
            No week has closed with points yet.
          </p>
        )}

        {!leaderboard.enabled ? (
          <p className="rounded-2xl border-2 border-dashed border-border bg-card p-4 text-sm text-muted-foreground">
            The family board is off in Settings. These highlights are still visible to grown-ups
            only.
          </p>
        ) : null}

        <div className="grid gap-3 md:grid-cols-2">
          <BoardList
            title="This week"
            rows={leaderboard.weekTop}
            empty="No points have been earned this week yet."
          />
          <BoardList
            title="All time"
            rows={leaderboard.allTimeTop}
            empty="No points have been earned yet."
          />
        </div>
      </section>

      <section aria-label="Per-learner stats" className="space-y-3">
        <h2 className="text-xl font-extrabold tracking-tight">Each learner</h2>
        {stats.profiles.length === 0 ? (
          <EmptyState
            title="No learners yet"
            message="Add a profile or send an invite and their usage will show up here."
          />
        ) : (
          <div className="overflow-x-auto rounded-2xl border-2 border-border bg-card">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-secondary/60 text-xs font-extrabold uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-3 py-2.5">Learner</th>
                  <th className="px-3 py-2.5">AI today</th>
                  <th className="px-3 py-2.5">Points (week)</th>
                  <th className="px-3 py-2.5">Points (all)</th>
                  <th className="px-3 py-2.5">Lessons</th>
                  <th className="px-3 py-2.5">Puzzles</th>
                  <th className="px-3 py-2.5">Projects</th>
                  <th className="px-3 py-2.5">Active days</th>
                  <th className="px-3 py-2.5">Last active</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {stats.profiles.map((profile) => (
                  <tr key={profile.id}>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="text-lg" aria-hidden>
                          {profile.avatar}
                        </span>
                        <span className="font-bold">{profile.name}</span>
                        <Badge variant={profile.tier === "explorer" ? "accent" : "default"}>
                          {tierLabel(profile.tier)}
                        </Badge>
                      </div>
                    </td>
                    <td className="px-3 py-2.5">{profile.aiUsedToday}</td>
                    <td className="px-3 py-2.5 font-bold">{profile.pointsWeek}</td>
                    <td className="px-3 py-2.5 font-bold">{profile.pointsAllTime}</td>
                    <td className="px-3 py-2.5">{profile.lessons}</td>
                    <td className="px-3 py-2.5">{profile.challenges}</td>
                    <td className="px-3 py-2.5">{profile.projects}</td>
                    <td className="px-3 py-2.5">{profile.activeDays}</td>
                    <td className="px-3 py-2.5 text-muted-foreground">
                      {profile.lastActiveAt ? formatRelative(profile.lastActiveAt) : "never"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
