import { ArrowUpRight, Loader2, RefreshCw, Trophy, Users } from "lucide-react";
import type { FamilyStats } from "@/lib/api";
import { Badge } from "@/components/ui/badge";

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border-2 border-border bg-background p-3">
      <p className="text-2xl font-extrabold leading-none">{value}</p>
      <p className="mt-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">{label}</p>
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

/**
 * The box between the "Manage KidLab" heading and the tabs. It replaces the old
 * reassurance paragraph with the facts an operator actually wants on arrival:
 * which release, how many accounts, and whether the family is using it.
 */
export function FamilyStatsCard({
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
  if (loading) {
    return (
      <div className="mb-5 flex min-h-24 items-center gap-2 rounded-2xl border-2 border-border bg-card px-4 text-sm font-bold text-muted-foreground">
        <Loader2 className="size-4 animate-spin" />
        Loading family stats…
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border-2 border-border bg-card px-4 py-3 text-sm">
        <p className="font-bold text-muted-foreground">Family stats are unavailable right now.</p>
        <button
          type="button"
          onClick={onRetry}
          className="focus-ring inline-flex min-h-10 items-center gap-2 rounded-xl border-2 border-border bg-background px-3 font-bold hover:border-accent-coral/60"
        >
          <RefreshCw className="size-4" />
          Try again
        </button>
      </div>
    );
  }

  const champion = stats.leaderboard.champion;

  return (
    <section
      aria-label="KidLab at a glance"
      className="mb-5 rounded-2xl border-2 border-border bg-card p-4 shadow-e1 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2">
            <span className="text-lg font-extrabold tracking-tight">KidLab v{stats.version}</span>
            <Badge variant="mint">running locally</Badge>
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            This home server is the only place the family's work lives. There are no ads and no
            outside tracking.
          </p>
        </div>
        <a
          href={stats.releaseUrl}
          target="_blank"
          rel="noreferrer"
          className="focus-ring inline-flex min-h-10 items-center gap-1.5 rounded-xl border-2 border-border bg-background px-3 text-sm font-bold hover:border-accent-coral/60"
        >
          Release notes
          <ArrowUpRight className="size-4" />
        </a>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <Stat label="Accounts" value={String(stats.counts.accounts)} hint={`${stats.counts.kids} kids`} />
        <Stat
          label="Learners"
          value={String(stats.counts.learners)}
          hint={`${stats.counts.linkedLearners} with a login`}
        />
        <Stat
          label="Points this week"
          value={String(stats.usage.pointsWeek)}
          hint={`${stats.usage.pointsAllTime} all time`}
        />
        <Stat
          label="AI helps today"
          value={String(stats.usage.aiToday)}
          hint={`${stats.usage.activeLearners7Days} active this week`}
        />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm font-semibold text-muted-foreground">
        {champion ? (
          <span className="inline-flex items-center gap-1.5">
            <Trophy className="size-4 text-[hsl(var(--accent-sunshine))]" />
            Last week's champion: {champion.name} with {champion.points} points.
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5">
            <Trophy className="size-4 text-muted-foreground" />
            No weekly champion yet.
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <Users className="size-4" />
          {stats.counts.pendingInvites} invite{stats.counts.pendingInvites === 1 ? "" : "s"} waiting
        </span>
      </div>
    </section>
  );
}
