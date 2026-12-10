import * as React from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Circle, Swords } from "lucide-react";
import { api, type ChallengeSummary, type LessonTier } from "@/lib/api";
import { getCompletedChallenges } from "@/lib/storage";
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
import { tierBadgeTone, tierName } from "@/pages/Learn";
import { cn } from "@/lib/utils";

type Filter = "all" | LessonTier;

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All tiers" },
  { value: "explorer", label: "Explorer" },
  { value: "builder", label: "Builder" },
  { value: "both", label: "Bonuses" },
];

export function ChallengesPage() {
  const [challenges, setChallenges] = React.useState<ChallengeSummary[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [filter, setFilter] = React.useState<Filter>("all");
  const [completed, setCompleted] = React.useState<string[]>([]);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setChallenges(await api.listChallenges());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load challenges.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    setCompleted(getCompletedChallenges());
    void load();
  }, [load]);

  const visible = React.useMemo(() => {
    const sorted = [...challenges].sort((a, b) => a.order - b.order);
    if (filter === "all") return sorted;
    return sorted.filter(
      (challenge) => challenge.tier === "both" || challenge.tier === filter,
    );
  }, [challenges, filter]);

  return (
    <div>
      <PageHeading
        eyebrow="Puzzles to solve"
        title="Challenges"
        description="Read the goal, write code in the sandbox, and press Check. Hints unlock one at a time."
        actions={
          <div className="w-full sm:w-52">
            <label htmlFor="challenge-tier" className="sr-only">
              Filter challenges by tier
            </label>
            <Select value={filter} onValueChange={(value) => setFilter(value as Filter)}>
              <SelectTrigger id="challenge-tier" aria-label="Filter challenges by tier">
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
        <LoadingState label="Loading challenges…" />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : visible.length === 0 ? (
        <EmptyState
          title="No challenges here yet"
          message="A parent can add challenges in the Parent area."
        />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((challenge) => {
            const done = completed.includes(challenge.slug);
            return (
              <li key={challenge.id}>
                <Link
                  to={`/challenges/${challenge.slug}`}
                  className={cn(
                    "focus-ring group flex h-full flex-col gap-3 rounded-2xl border bg-card p-5 shadow-sm transition-all",
                    "hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-soft",
                    done ? "border-success/40" : "border-border",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Swords className="size-5" />
                    </span>
                    <div className="flex items-center gap-2">
                      <Badge variant={tierBadgeTone(challenge.tier)}>
                        {tierName(challenge.tier)}
                      </Badge>
                      {done ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-success">
                          <CheckCircle2 className="size-4" />
                          Done
                        </span>
                      ) : (
                        <Circle className="size-4 text-muted-foreground/40" aria-label="Not done yet" />
                      )}
                    </div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-lg font-bold leading-tight">{challenge.title}</h2>
                    <p className="mt-1 line-clamp-3 text-sm text-muted-foreground">
                      {challenge.summary}
                    </p>
                  </div>
                  <span className="text-sm font-bold text-primary">
                    {done ? "Play again" : "Start challenge"}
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
