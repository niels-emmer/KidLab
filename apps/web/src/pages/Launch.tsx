import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Shield, Sparkles } from "lucide-react";
import { useProfile, tierLabel } from "@/contexts/ProfileProvider";
import { ThemeToggle } from "@/contexts/ThemeProvider";
import { Badge } from "@/components/ui/badge";
import { ErrorState, LoadingState } from "@/components/States";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function LaunchPage() {
  const { profiles, loading, error, refresh, selectProfile } = useProfile();
  const navigate = useNavigate();

  function choose(id: string) {
    selectProfile(id);
    navigate("/home");
  }

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(circle_at_20%_10%,hsl(var(--primary)/0.16),transparent_45%),radial-gradient(circle_at_85%_20%,hsl(var(--accent)/0.5),transparent_40%)]"
      />

      <header className="container flex items-center justify-between py-5">
        <div className="flex items-center gap-2 text-lg font-black tracking-tight">
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            🧪
          </span>
          KidLab
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Link
            to="/parent"
            className="focus-ring flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <Shield className="size-4" />
            Parent
          </Link>
        </div>
      </header>

      <main className="container flex flex-1 flex-col justify-center py-10">
        <div className="mx-auto w-full max-w-4xl text-center">
          <div className="mx-auto mb-4 inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-primary">
            <Sparkles className="size-3.5" />
            Who's learning today?
          </div>
          <h1 className="text-balance text-4xl font-black tracking-tight sm:text-5xl">
            Pick your explorer
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-pretty text-muted-foreground">
            Choose a profile to open your lessons, challenges, and studio. Everything stays on
            your family's home server.
          </p>

          <div className="mt-10">
            {loading ? (
              <LoadingState label="Loading profiles…" />
            ) : error ? (
              <ErrorState
                title="Can't reach the KidLab server"
                message={error}
                onRetry={() => void refresh()}
              />
            ) : profiles.length === 0 ? (
              <Card className="mx-auto max-w-md">
                <CardContent className="flex flex-col items-center gap-3 p-8 text-center">
                  <span className="text-4xl">👋</span>
                  <p className="text-lg font-bold">No profiles yet</p>
                  <p className="text-sm text-muted-foreground">
                    Ask a parent to add the first profile from the Parent area.
                  </p>
                  <Link
                    to="/parent"
                    className="focus-ring mt-2 inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
                  >
                    Open Parent area
                    <ArrowRight className="size-4" />
                  </Link>
                </CardContent>
              </Card>
            ) : (
              <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {profiles.map((profile) => (
                  <li key={profile.id}>
                    <button
                      type="button"
                      onClick={() => choose(profile.id)}
                      className={cn(
                        "focus-ring group flex w-full flex-col items-center gap-3 rounded-2xl border border-border bg-card p-6 text-center shadow-sm transition-all",
                        "hover:-translate-y-1 hover:border-primary/50 hover:shadow-soft",
                      )}
                    >
                      <span
                        className="flex size-20 items-center justify-center rounded-full bg-secondary text-4xl ring-4 ring-background transition-transform group-hover:scale-105"
                        aria-hidden
                      >
                        {profile.avatar}
                      </span>
                      <span className="text-xl font-bold">{profile.name}</span>
                      <Badge variant={profile.tier === "explorer" ? "accent" : "default"}>
                        {tierLabel(profile.tier)}
                      </Badge>
                      <span className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-primary">
                        Let's go
                        <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
