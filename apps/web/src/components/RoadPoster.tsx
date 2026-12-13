import * as React from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The P1 art fallback: a local, poster-style tile built from the app's accent
 * tokens plus a Lucide icon. P2 supplies the real 16:9 SVG heroes and chapter
 * banners; until then (or if a key is missing) this is what the child sees — no
 * network request, no grey box, no empty alt-text hole.
 */

const ACCENT_TILE: Record<string, string> = {
  sky: "bg-accent-sky-soft text-[hsl(var(--accent-sky))]",
  mint: "bg-accent-mint-soft text-[hsl(var(--accent-mint))]",
  grape: "bg-accent-grape-soft text-[hsl(var(--accent-grape))]",
  sunshine: "bg-accent-sunshine-soft text-[hsl(var(--accent-sunshine))]",
  coral: "bg-accent-coral-soft text-[hsl(var(--accent-coral))]",
  bubblegum: "bg-accent-bubblegum-soft text-[hsl(var(--accent-bubblegum))]",
};

export function accentTile(accent: string): string {
  return ACCENT_TILE[accent] ?? ACCENT_TILE.sky;
}

export function RoadPoster({
  icon: Icon,
  accent = "sky",
  label,
  caption,
  ratio = "16 / 9",
  className,
}: {
  icon: LucideIcon;
  accent?: string;
  /** Accessible description of the concept. */
  label: string;
  /** Optional small corner text (e.g. "Lesson 3" or "Chapter 2"). */
  caption?: React.ReactNode;
  /** CSS aspect-ratio; the lesson hero is 16/9, a chapter banner is wider. */
  ratio?: string;
  className?: string;
}) {
  return (
    <div
      role="img"
      aria-label={label}
      className={cn(
        "relative isolate flex items-center justify-center overflow-hidden rounded-2xl border-[3px] border-border shadow-[0_4px_0_hsl(var(--secondary))]",
        accentTile(accent),
        className,
      )}
      style={{ aspectRatio: ratio }}
    >
      {/* Decorative shapes keep the poster legible without text inside the art. */}
      <span aria-hidden className="absolute -left-6 -top-8 size-24 rounded-full bg-white/25" />
      <span aria-hidden className="absolute -bottom-10 -right-4 size-28 rounded-full bg-white/20" />
      <Icon className="relative size-14 sm:size-20" strokeWidth={2.25} aria-hidden />
      {caption ? (
        <span className="absolute bottom-2 left-3 rounded-full border-2 border-border bg-card px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">
          {caption}
        </span>
      ) : null}
    </div>
  );
}
