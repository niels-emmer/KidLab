import * as React from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Award,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Eye,
  FlaskConical,
  FolderOpen,
  Home,
  LogOut,
  Map,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  Wand2,
} from "lucide-react";
import { ThemeToggle } from "@/contexts/ThemeProvider";
import { tierLabel, useProfile } from "@/contexts/ProfileProvider";
import { CertificateOverlay } from "@/components/CertificateOverlay";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { setSoundEnabled, useSoundEnabled } from "@/lib/storage";

const NAV_ITEMS = [
  { to: "/road", label: "Road", icon: Map, accent: "sky" },
  { to: "/challenges", label: "Play", icon: Swords, accent: "bubblegum" },
  { to: "/studio", label: "Make", icon: Wand2, accent: "grape" },
  { to: "/scoreboard", label: "Trophies", icon: Trophy, accent: "sunshine" },
] as const;

/** Desktop has room for the second learning door; the four-tab bar does not. */
const DESKTOP_EXTRA_NAV = { to: "/learn", label: "Pick a lesson", icon: BookOpen } as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const { profile, account, isParent, isPreview, logout } = useProfile();
  const navigate = useNavigate();
  const [stuffOpen, setStuffOpen] = React.useState(false);

  async function signOut() {
    await logout();
    setStuffOpen(false);
    navigate("/", { replace: true });
  }

  return (
    <div className="sunny-shell flex min-h-screen flex-col">
      <a
        href="#main"
        className="focus-ring sr-only z-50 rounded-xl bg-card px-4 py-3 font-bold focus:not-sr-only focus:absolute focus:left-4 focus:top-4"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/70">
        <div className="container flex items-center gap-3 py-3">
          <NavLink
            to={isParent ? "/parent" : profile ? "/home" : "/"}
            className="focus-ring flex items-center gap-2 rounded-xl text-lg font-extrabold tracking-tight"
          >
            <span className="flex size-11 items-center justify-center rounded-2xl bg-accent-coral text-2xl shadow-[0_3px_0_hsl(var(--primary-strong))]">
              🧪
            </span>
            KidLab
          </NavLink>

          {!isParent ? (
            <nav aria-label="Main" className="ml-2 hidden items-center gap-1 md:flex">
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    cn(
                      "focus-ring flex min-h-12 items-center gap-2 whitespace-nowrap rounded-xl px-4 text-[16px] font-bold transition-colors",
                      isActive
                        ? "bg-card text-foreground shadow-e1"
                        : "text-muted-foreground hover:bg-card hover:text-foreground",
                    )
                  }
                >
                  <item.icon className="size-5" />
                  {item.label}
                </NavLink>
              ))}
              <NavLink
                to={DESKTOP_EXTRA_NAV.to}
                className={({ isActive }) =>
                  cn(
                    // Only show the fifth link once the four-tab header plus this
                    // item and the account cluster fit; below ~1060 px it pushed
                    // the profile/sound/theme controls off-screen (768–1049).
                    "focus-ring ml-1 hidden min-h-12 items-center gap-2 whitespace-nowrap rounded-xl border-2 border-border px-4 text-[15px] font-bold transition-colors min-[1060px]:flex",
                    isActive
                      ? "border-accent-coral/50 bg-card text-foreground shadow-e1"
                      : "text-muted-foreground hover:bg-card hover:text-foreground",
                  )
                }
              >
                <DESKTOP_EXTRA_NAV.icon className="size-5" />
                {DESKTOP_EXTRA_NAV.label}
              </NavLink>
            </nav>
          ) : null}

          <div className="ml-auto flex items-center gap-2">
            <SoundToggle />
            <ThemeToggle />
            {isParent || isPreview ? (
              <GrownupsMenu onSignOut={signOut} />
            ) : profile ? (
              <button
                type="button"
                onClick={() => setStuffOpen(true)}
                aria-haspopup="dialog"
                className="focus-ring flex min-h-12 items-center gap-2 rounded-full border-2 border-border bg-card py-1 pl-1 pr-3 text-left transition-colors hover:border-accent-coral/50"
              >
                <span
                  className="flex size-9 items-center justify-center rounded-full bg-accent-grape-soft text-lg"
                  aria-hidden
                >
                  {profile.avatar}
                </span>
                <span className="hidden text-sm font-extrabold sm:block">{profile.name}</span>
                <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                <span className="sr-only">Open my stuff</span>
              </button>
            ) : account ? (
              <Button variant="outline" onClick={signOut}>
                <LogOut className="size-4" />
                Log out
              </Button>
            ) : (
              <Button variant="outline" onClick={() => navigate("/")}>
                Log in
              </Button>
            )}
          </div>
        </div>
      </header>

      {isPreview ? <PreviewBanner /> : null}

      <main id="main" className="flex-1 pb-24 md:pb-0">
        <div className="container py-6 sm:py-9">{children}</div>
      </main>

      <footer className="mt-auto border-t border-border/80 pb-24 pt-6 md:pb-6">
        <div className="container flex flex-col items-center justify-between gap-2 text-sm text-muted-foreground sm:flex-row">
          <p className="font-semibold">Your work stays on this home computer.</p>
          <p>Made for curious minds 🌱</p>
        </div>
      </footer>

      {/* Mobile bottom destinations (kids only) */}
      {!isParent ? (
        <nav
          aria-label="Main"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 backdrop-blur md:hidden"
          style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        >
          <div className="grid grid-cols-4">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    "focus-ring flex min-h-[62px] flex-col items-center justify-center gap-0.5 text-[12px] font-bold transition-colors",
                    isActive
                      ? "bg-accent-coral-soft text-[hsl(var(--primary-strong))]"
                      : "text-muted-foreground hover:bg-secondary",
                  )
                }
              >
                <item.icon className="size-6" />
                {item.label}
              </NavLink>
            ))}
          </div>
        </nav>
      ) : null}

      <Dialog open={stuffOpen} onOpenChange={setStuffOpen}>
        <DialogContent className="left-auto right-0 top-0 flex h-[100dvh] max-h-[100dvh] w-full max-w-sm translate-x-0 translate-y-0 flex-col gap-0 rounded-none rounded-l-3xl p-0 sm:max-w-sm">
          <div className="shrink-0 border-b border-border p-5 pr-16">
            <DialogTitle className="flex items-center gap-3">
              <span className="flex size-12 items-center justify-center rounded-full bg-accent-grape-soft text-2xl">
                {profile?.avatar ?? "🧑"}
              </span>
              <span>
                {profile?.name ?? "My stuff"}
                {profile ? (
                  <span className="mt-0.5 block text-sm font-semibold text-muted-foreground">
                    {tierLabel(profile.tier)}
                  </span>
                ) : null}
              </span>
            </DialogTitle>
            <DialogDescription className="mt-2">
              Your projects, your progress, and your own login.
            </DialogDescription>
          </div>

          <div className="scrollbar-thin flex-1 overflow-y-auto p-3">
            <ul className="space-y-1">
              <SheetLink to="/home" icon={<Home className="size-5" />} onNavigate={() => setStuffOpen(false)}>
                Home
              </SheetLink>
              <SheetLink
                to="/studio"
                icon={<FolderOpen className="size-5" />}
                onNavigate={() => setStuffOpen(false)}
              >
                My projects
              </SheetLink>
              <SheetLink
                to="/learn"
                icon={<Sparkles className="size-5" />}
                onNavigate={() => setStuffOpen(false)}
              >
                My lessons
              </SheetLink>
              <SheetLink
                to="/scoreboard"
                icon={<Trophy className="size-5" />}
                onNavigate={() => setStuffOpen(false)}
              >
                My trophies
              </SheetLink>
              <SheetLink
                to="/certificates"
                icon={<Award className="size-5" />}
                onNavigate={() => setStuffOpen(false)}
              >
                My certificates
              </SheetLink>
            </ul>

            <div className="my-3 h-px bg-border" />

            <div className="px-3 py-2">
              <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Theme</p>
              <ThemeToggle className="mt-2" />
            </div>

            <div className="my-3 h-px bg-border" />

            <div className="mt-4 px-1">
              <button
                type="button"
                onClick={signOut}
                className="focus-ring flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-[16px] font-bold text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                <LogOut className="size-5" />
                Log out
              </button>
            </div>
          </div>

          <div className="shrink-0 border-t border-border p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
              <FlaskConical className="size-4" />
              Local only. No ads, no tracking.
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SoundToggle() {
  const soundOn = useSoundEnabled();
  return (
    <button
      type="button"
      onClick={() => setSoundEnabled(!soundOn)}
      aria-pressed={soundOn}
      aria-label={soundOn ? "Turn sound off" : "Turn sound on"}
      title={soundOn ? "Sound is on" : "Sound is off"}
      className="focus-ring flex min-h-12 items-center gap-2 rounded-xl border-2 border-border bg-card px-3 text-sm font-extrabold text-muted-foreground transition-colors hover:text-foreground"
    >
      {soundOn ? <Volume2 className="size-5" /> : <VolumeX className="size-5" />}
      <span className="hidden sm:inline">Sound</span>
    </button>
  );
}

function GrownupsMenu({ onSignOut }: { onSignOut: () => Promise<void> }) {
  const { isPreview, previewTier, startPreview, exitPreview } = useProfile();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [open, setOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const wrapRef = React.useRef<HTMLDivElement>(null);
  const closeTimer = React.useRef<number | null>(null);

  function clearCloseTimer() {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  }

  function scheduleClose() {
    clearCloseTimer();
    closeTimer.current = window.setTimeout(() => {
      setOpen(false);
      closeTimer.current = null;
    }, 180);
  }

  React.useEffect(() => {
    return () => {
      if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    };
  }, []);

  React.useEffect(() => {
    if (!open) return;
    function onPointer(event: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function viewAs(tier: "explorer" | "builder") {
    setBusy(true);
    setOpen(false);
    try {
      await startPreview(tier);
      navigate("/home");
    } catch (err) {
      toast({
        title: "Couldn't open that view",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    } finally {
      setBusy(false);
    }
  }

  async function manage() {
    setOpen(false);
    try {
      if (isPreview) await exitPreview();
      navigate("/parent");
    } catch (err) {
      toast({
        title: "Couldn't leave the preview",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    }
  }

  async function leavePreview() {
    setBusy(true);
    setOpen(false);
    try {
      await exitPreview();
      navigate("/parent");
    } catch (err) {
      toast({
        title: "Couldn't leave the preview",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    } finally {
      setBusy(false);
    }
  }

  const label = previewTier === "explorer" ? "Explorer" : "Builder";

  return (
    <div
      ref={wrapRef}
      className="relative"
      onMouseEnter={() => {
        clearCloseTimer();
        setOpen(true);
      }}
      onMouseLeave={scheduleClose}
    >
      <button
        type="button"
        onClick={() => {
          clearCloseTimer();
          setOpen(true);
        }}
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={busy}
        className="focus-ring flex min-h-12 items-center gap-2 rounded-full border-2 border-border bg-card px-3 text-sm font-extrabold transition-colors hover:border-accent-coral/50 disabled:opacity-60"
      >
        {isPreview ? <Eye className="size-4 text-primary" /> : <Shield className="size-4 text-primary" />}
        <span className={isPreview ? "hidden lg:block" : "hidden sm:block"}>
          {isPreview ? `Viewing as ${label}` : "Grown-ups"}
        </span>
        <ChevronDown className="size-4 text-muted-foreground" aria-hidden />
        <span className="sr-only">
          {isPreview ? "Preview menu, currently the " + label + " view" : "Grown-ups menu"}
        </span>
      </button>

      {open ? (
        <div
          role="menu"
          aria-label="Grown-ups"
          onMouseEnter={clearCloseTimer}
          onMouseLeave={scheduleClose}
          className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-64 rounded-2xl border-2 border-border bg-card p-2 shadow-e2"
        >
          <p className="px-3 py-2 text-xs font-extrabold uppercase tracking-[0.12em] text-muted-foreground">
            {isPreview ? `${label} preview` : "Grown-ups"}
          </p>
          <MenuButton icon={<Shield className="size-4" />} onClick={() => void manage()}>
            Manage KidLab
          </MenuButton>
          {previewTier !== "explorer" ? (
            <MenuButton icon={<Eye className="size-4" />} onClick={() => void viewAs("explorer")}>
              View as Explorer
            </MenuButton>
          ) : null}
          {previewTier !== "builder" ? (
            <MenuButton icon={<Eye className="size-4" />} onClick={() => void viewAs("builder")}>
              View as Builder
            </MenuButton>
          ) : null}
          {isPreview ? (
            <MenuButton icon={<ArrowLeft className="size-4" />} onClick={() => void leavePreview()}>
              Exit kid view
            </MenuButton>
          ) : null}
          <div className="my-1 h-px bg-border" />
          <MenuButton icon={<LogOut className="size-4" />} onClick={() => void onSignOut()}>
            Log out
          </MenuButton>
        </div>
      ) : null}
    </div>
  );
}

function MenuButton({
  icon,
  children,
  onClick,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className="focus-ring flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] font-bold text-foreground transition-colors hover:bg-secondary"
    >
      <span className="text-primary">{icon}</span>
      {children}
    </button>
  );
}

function PreviewBanner() {
  const { previewTier, exitPreview } = useProfile();
  const navigate = useNavigate();
  const [busy, setBusy] = React.useState(false);
  const label = previewTier === "explorer" ? "Explorer" : "Builder";

  async function leave() {
    setBusy(true);
    try {
      await exitPreview();
      navigate("/parent");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="border-b border-border bg-accent-sky-soft">
      <div className="container flex flex-wrap items-center gap-3 py-2.5 text-sm font-bold text-[#175A73] dark:text-accent-sky">
        <Eye className="size-4 shrink-0" />
        <span>
          You are seeing the {label} view. Changes stay on a hidden preview profile.
        </span>
        <button
          type="button"
          onClick={() => void leave()}
          disabled={busy}
          className="focus-ring ml-auto min-h-11 rounded-xl border-2 border-accent-sky/50 bg-card px-3 text-sm font-extrabold text-foreground hover:border-accent-coral/60 disabled:opacity-60"
        >
          Exit preview
        </button>
      </div>
    </div>
  );
}

function SheetLink({
  to,
  icon,
  children,
  onNavigate,
}: {
  to: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  onNavigate: () => void;
}) {
  return (
    <li>
      <Link
        to={to}
        onClick={onNavigate}
        className="focus-ring flex min-h-[64px] items-center gap-3 rounded-xl px-3 text-[17px] font-bold transition-colors hover:bg-secondary"
      >
        <span className="flex size-11 items-center justify-center rounded-xl bg-secondary text-primary">
          {icon}
        </span>
        {children}
        <ChevronRight className="ml-auto size-5 text-muted-foreground" />
      </Link>
    </li>
  );
}

export function ShellLayout() {
  return (
    <AppShell>
      <Outlet />
      <CertificateOverlay />
    </AppShell>
  );
}

export function PageHeading({
  eyebrow,
  title,
  description,
  actions,
  icon,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
  /** Optional section artwork shown beside the title. */
  icon?: React.ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="inline-flex items-center gap-2 rounded-full border-2 border-accent-sunshine/50 bg-accent-sunshine-soft px-3 py-1 text-xs font-extrabold uppercase tracking-[0.12em] text-warning">
            {eyebrow}
          </p>
        ) : null}
        <div className="mt-3 flex items-center gap-3">
          {icon ? <span className="shrink-0">{icon}</span> : null}
          <h1 className="text-balance text-3xl font-extrabold tracking-tight sm:text-4xl">
            {title}
          </h1>
        </div>
        {description ? (
          <p className="mt-2 max-w-2xl text-[18px] text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function Breadcrumb({
  items,
}: {
  items: { label: string; to?: string }[];
}) {
  return (
    <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1 text-[15px] font-bold">
      {items.map((item, index) => {
        const last = index === items.length - 1;
        return (
          <React.Fragment key={`${item.label}-${index}`}>
            {item.to && !last ? (
              <Link
                to={item.to}
                className="focus-ring flex min-h-12 items-center gap-1.5 rounded-lg px-2 text-muted-foreground hover:bg-card hover:text-foreground"
              >
                {index === 0 ? <ArrowLeft className="size-4" /> : null}
                {item.label}
              </Link>
            ) : (
              <span
                aria-current={last ? "page" : undefined}
                className={cn("px-2", last ? "text-foreground" : "text-muted-foreground")}
              >
                {item.label}
              </span>
            )}
            {!last ? (
              <ChevronRight className="size-4 text-muted-foreground/60" aria-hidden />
            ) : null}
          </React.Fragment>
        );
      })}
    </nav>
  );
}
