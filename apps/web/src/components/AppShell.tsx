import type * as React from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { BookOpen, FlaskConical, Home, LogOut, Shield, Swords } from "lucide-react";
import { ThemeToggle } from "@/contexts/ThemeProvider";
import { tierLabel, useProfile } from "@/contexts/ProfileProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { to: "/home", label: "Home", icon: Home },
  { to: "/learn", label: "Learn", icon: BookOpen },
  { to: "/challenges", label: "Challenges", icon: Swords },
  { to: "/studio", label: "Studio", icon: FlaskConical },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { profile, clearProfile } = useProfile();
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/70">
        <div className="container flex flex-wrap items-center gap-3 py-3">
          <NavLink
            to={profile ? "/home" : "/"}
            className="focus-ring flex items-center gap-2 rounded-lg text-lg font-black tracking-tight"
          >
            <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              🧪
            </span>
            KidLab
          </NavLink>

          <nav
            aria-label="Main"
            className="order-3 flex w-full items-center gap-1 overflow-x-auto sm:order-none sm:w-auto"
          >
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    "focus-ring flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold transition-colors",
                    isActive
                      ? "bg-primary/12 text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )
                }
              >
                <item.icon className="size-4" />
                {item.label}
              </NavLink>
            ))}
            <NavLink
              to="/parent"
              className={({ isActive }) =>
                cn(
                  "focus-ring flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold transition-colors",
                  isActive
                    ? "bg-primary/12 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )
              }
            >
              <Shield className="size-4" />
              Parent
            </NavLink>
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            {profile ? (
              <div className="flex items-center gap-2 rounded-full border border-border bg-card py-1 pl-1 pr-2">
                <span
                  className="flex size-9 items-center justify-center rounded-full bg-secondary text-lg"
                  aria-hidden
                >
                  {profile.avatar}
                </span>
                <div className="hidden leading-tight sm:block">
                  <p className="max-w-[9rem] truncate text-sm font-bold">{profile.name}</p>
                  <p className="text-[11px] font-semibold text-muted-foreground">
                    {tierLabel(profile.tier)}
                  </p>
                </div>
                <Badge variant={profile.tier === "explorer" ? "accent" : "default"} className="hidden md:inline-flex">
                  {tierLabel(profile.tier)}
                </Badge>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-9 rounded-full"
                  aria-label="Switch profile"
                  title="Switch profile"
                  onClick={() => {
                    clearProfile();
                    navigate("/");
                  }}
                >
                  <LogOut className="size-4" />
                </Button>
              </div>
            ) : (
              <Button variant="outline" size="sm" onClick={() => navigate("/")}>
                Choose profile
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        <div className="container py-6 sm:py-8">{children}</div>
      </main>

      <footer className="border-t border-border py-5">
        <div className="container flex flex-col items-center justify-between gap-2 text-xs text-muted-foreground sm:flex-row">
          <p>KidLab runs on your family's home server. Nothing leaves the house.</p>
          <p>Made for curious minds.</p>
        </div>
      </footer>
    </div>
  );
}

export function ShellLayout() {
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}

export function PageHeading({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="text-xs font-bold uppercase tracking-widest text-primary">{eyebrow}</p>
        ) : null}
        <h1 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">{title}</h1>
        {description ? (
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
