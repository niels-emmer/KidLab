import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, FlaskConical, Sparkles, Swords } from "lucide-react";
import { useProfile } from "@/contexts/ProfileProvider";
import { ThemeToggle } from "@/contexts/ThemeProvider";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/Progress";
import { PageHeading } from "@/components/AppShell";
import { cn } from "@/lib/utils";

const DESTINATIONS = [
  {
    to: "/learn",
    title: "Learn",
    description: "Guided lessons with videos, diagrams, and hands-on projects.",
    icon: BookOpen,
    tint: "from-sky-500/15 to-sky-500/5 text-sky-600 dark:text-sky-300",
  },
  {
    to: "/challenges",
    title: "Challenges",
    description: "Puzzles to solve in the sandbox, with hints when you need them.",
    icon: Swords,
    tint: "from-violet-500/15 to-violet-500/5 text-violet-600 dark:text-violet-300",
  },
  {
    to: "/studio",
    title: "Studio",
    description: "Build your own apps, games, stories, and chatbots.",
    icon: FlaskConical,
    tint: "from-emerald-500/15 to-emerald-500/5 text-emerald-600 dark:text-emerald-300",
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
  if (!profile) return null;

  const limit = Math.max(profile.dailyAiLimit, 0);
  const used = Math.max(profile.aiUsedToday, 0);
  const remaining = Math.max(limit - used, 0);
  const ratio = limit > 0 ? Math.min(used / limit, 1) : 0;
  const atLimit = limit > 0 && remaining === 0;

  return (
    <div className="space-y-8">
      <PageHeading
        eyebrow="Your home base"
        title={`${greeting()}, ${profile.name}!`}
        description="What would you like to make or discover today?"
        actions={<ThemeToggle className="hidden sm:inline-flex" />}
      />

      <section aria-label="Daily AI coach usage">
        <div className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-2xl">
              🤖
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold">AI mentor today</h2>
                {atLimit ? (
                  <Badge variant="warning">All used up</Badge>
                ) : (
                  <Badge variant="success">{remaining} left</Badge>
                )}
              </div>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {used} of {limit} help requests used today
              </p>
              <Progress
                value={Math.round(ratio * 100)}
                className="mt-3 w-full max-w-xs"
                aria-label="Daily AI usage"
              />
            </div>
          </div>
          <p className="max-w-xs text-sm text-muted-foreground">
            {atLimit
              ? "You've reached today's limit. Keep building — it resets tomorrow!"
              : "Ask the mentor to explain code, give hints, or challenge you."}
          </p>
        </div>
      </section>

      <section aria-label="Things to do" className="grid gap-4 md:grid-cols-3">
        {DESTINATIONS.map((destination) => (
          <Link
            key={destination.to}
            to={destination.to}
            className="focus-ring group flex flex-col gap-4 rounded-2xl border border-border bg-card p-6 shadow-sm transition-all hover:-translate-y-1 hover:border-primary/40 hover:shadow-soft"
          >
            <span
              className={cn(
                "flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br",
                destination.tint,
              )}
            >
              <destination.icon className="size-7" />
            </span>
            <div className="min-w-0">
              <h2 className="text-xl font-bold">{destination.title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{destination.description}</p>
            </div>
            <span className="mt-auto inline-flex items-center gap-1 text-sm font-bold text-primary">
              Open
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </span>
          </Link>
        ))}
      </section>

      <section className="rounded-2xl border border-dashed border-border p-6">
        <div className="flex items-center gap-2 text-sm font-bold text-muted-foreground">
          <Sparkles className="size-4 text-primary" />
          Tip for today
        </div>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Try a lesson, then press <strong className="text-foreground">Try This Now</strong> to
          open its starter code in the Studio. Change one line, run it, and see what happens.
        </p>
      </section>
    </div>
  );
}
