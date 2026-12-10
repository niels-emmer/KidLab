import * as React from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Lock, Shield, Sparkles } from "lucide-react";
import { api, type AppConfig } from "@/lib/api";
import { useProfile } from "@/contexts/ProfileProvider";
import { ThemeToggle } from "@/contexts/ThemeProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ErrorState, LoadingState } from "@/components/States";
import { Byte } from "@/components/Byte";
import { ReadAloud } from "@/components/ReadAloud";
import { SetupWizard } from "@/components/SetupWizard";
import { cn } from "@/lib/utils";

export function LaunchPage() {
  const { profiles, loading, error, refresh, selectProfile } = useProfile();
  const navigate = useNavigate();
  const [config, setConfig] = React.useState<AppConfig | null>(null);
  const [configLoading, setConfigLoading] = React.useState(true);

  React.useEffect(() => {
    let cancelled = false;
    api
      .config()
      .then((next) => {
        if (!cancelled) setConfig(next);
      })
      .catch(() => {
        if (!cancelled) setConfig(null);
      })
      .finally(() => {
        if (!cancelled) setConfigLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function choose(id: string) {
    selectProfile(id);
    navigate("/home");
  }

  if (configLoading) {
    return (
      <div className="sunny-shell flex min-h-screen items-center justify-center">
        <LoadingState label="Getting things ready…" />
      </div>
    );
  }

  // A fresh database never renders a broken/empty profile grid: it shows the
  // first-run wizard instead.
  if (config?.needsSetup) {
    return <SetupWizard />;
  }

  return (
    <div className="sunny-shell relative flex min-h-screen flex-col overflow-x-clip">
      <header className="container flex items-center justify-between gap-3 py-4">
        <Link to="/" className="focus-ring flex items-center gap-2 rounded-xl text-xl font-extrabold tracking-tight">
          <span className="flex size-11 items-center justify-center rounded-2xl bg-accent-coral text-2xl shadow-[0_3px_0_hsl(var(--primary-strong))]">
            🧪
          </span>
          KidLab
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle className="hidden sm:inline-flex" />
          <Link
            to="/parent"
            className="focus-ring flex min-h-12 items-center gap-2 rounded-xl px-3 text-[15px] font-bold text-muted-foreground hover:bg-card hover:text-foreground"
          >
            <Shield className="size-5" />
            Grown-ups
          </Link>
        </div>
      </header>

      <main className="container flex flex-1 flex-col justify-center py-8 sm:py-12">
        <div className="mx-auto w-full max-w-4xl text-center">
          <div className="flex justify-center">
            <Byte className="size-20 sm:size-28" />
          </div>
          <div className="mx-auto mt-2 inline-flex items-center gap-2 rounded-full border-2 border-border bg-card px-4 py-1.5 text-xs font-extrabold uppercase tracking-[0.14em] text-primary shadow-sticker">
            <Sparkles className="size-4" />
            Who's learning today?
          </div>
          <h1 className="mt-5 text-balance text-4xl font-extrabold tracking-tight sm:text-5xl">
            Who's playing today?
          </h1>
          <div className="mx-auto mt-3 flex max-w-xl flex-wrap items-center justify-center gap-2">
            <p className="text-pretty text-[19px] text-muted-foreground">
              Pick your name. Your work stays on this home computer.
            </p>
            <ReadAloud compact text="Who's playing today? Pick your name." />
          </div>

          <div className="mt-9">
            {loading ? (
              <LoadingState label="Loading profiles…" />
            ) : error ? (
              <ErrorState
                title="Can't reach the KidLab server"
                message={error}
                onRetry={() => void refresh()}
              />
            ) : profiles.length === 0 ? (
              <div className="mx-auto flex max-w-md flex-col items-center gap-4 rounded-3xl border-2 border-border bg-card p-8 text-center shadow-e2">
                <Byte state="oops" className="size-24" />
                <div>
                  <p className="text-xl font-extrabold">No profiles yet</p>
                  <p className="mt-1 text-[15px] text-muted-foreground">
                    Ask a grown-up to add the first profile from the Grown-ups area.
                  </p>
                </div>
                <Button asChild>
                  <Link to="/parent">
                    Open Grown-ups area
                    <ArrowRight className="size-5" />
                  </Link>
                </Button>
              </div>
            ) : (
              <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                {profiles.map((profile, index) => {
                  const explorer = profile.tier === "explorer";
                  return (
                    <li key={profile.id}>
                      <button
                        type="button"
                        onClick={() => choose(profile.id)}
                        className={cn(
                          "focus-ring group relative flex min-h-0 w-full flex-col items-center gap-2 rounded-[28px] border-[3px] bg-card px-5 py-6 text-center shadow-[0_8px_0_hsl(var(--secondary))] transition-all duration-200 sm:min-h-[300px] sm:py-8",
                          "max-sm:flex-row max-sm:items-center max-sm:gap-3 max-sm:text-left",
                          "hover:-translate-y-1 hover:shadow-[0_14px_0_hsl(var(--secondary)),0_26px_40px_-30px_hsl(230_40%_12%/0.5)]",
                          explorer ? "border-accent-mint/50" : "border-accent-grape/30",
                        )}
                      >
                        <span
                          className={cn(
                            "absolute -right-2 -top-3 rotate-3 rounded-xl border-2 px-3 py-1 text-xs font-extrabold",
                            explorer
                              ? "border-[#2CA8D0] bg-accent-sky text-[#102530]"
                              : "border-[#E8AE24] bg-accent-sunshine text-[#2B1B00]",
                          )}
                        >
                          Player {index + 1}
                        </span>
                        <span
                          className={cn(
                            "flex size-20 shrink-0 items-center justify-center rounded-full text-4xl sm:size-28 sm:text-6xl",
                            explorer
                              ? "bg-accent-mint-soft shadow-[0_0_0_6px_hsl(var(--accent-mint)/0.12)]"
                              : "bg-accent-grape-soft shadow-[0_0_0_6px_hsl(var(--accent-grape)/0.10)]",
                          )}
                          aria-hidden
                        >
                          {profile.avatar}
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col items-center gap-1.5 max-sm:items-start">
                          <span className="text-2xl font-extrabold tracking-tight sm:mt-2 sm:text-3xl">
                            {profile.name}
                          </span>
                          <Badge variant={explorer ? "mint" : "grape"}>
                            {explorer ? "🌱 Explorer" : "🔧 Builder"}
                          </Badge>
                          <span className="text-sm text-muted-foreground sm:text-[15px]">
                            {explorer ? "Explorer: taps and picks" : "Builder: types code"}
                          </span>
                        </span>
                        <span className="mt-auto inline-flex shrink-0 items-center gap-2 pt-3 text-[17px] font-extrabold text-primary max-sm:mt-0 max-sm:pt-0">
                          <span className="max-sm:sr-only">Let's go</span>
                          <ArrowRight className="size-6 transition-transform group-hover:translate-x-1 sm:size-5" />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <p className="mt-8 inline-flex items-center gap-2 text-[15px] text-muted-foreground">
            <Lock className="size-4" />
            Nothing leaves this home computer.
          </p>
        </div>
      </main>
    </div>
  );
}
