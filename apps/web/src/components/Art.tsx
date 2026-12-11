import { useTheme } from "@/contexts/ThemeProvider";
import { cn } from "@/lib/utils";

import classroomDay from "@/assets/illustrations/classroom-day.webp";
import classroomNight from "@/assets/illustrations/classroom-night.webp";
import workshopDay from "@/assets/illustrations/workshop-day.webp";
import workshopNight from "@/assets/illustrations/workshop-night.webp";

import robotHi from "@/assets/mascot/robot-hi.webp";
import robotHappy from "@/assets/mascot/robot-happy.webp";
import robotSmile from "@/assets/mascot/robot-smile.webp";

import beaker from "@/assets/icons/beaker.webp";
import gem from "@/assets/icons/gem.webp";
import lightbulb from "@/assets/icons/lightbulb.webp";
import magnifier from "@/assets/icons/magnifier.webp";
import medal from "@/assets/icons/medal.webp";
import notebook from "@/assets/icons/notebook.webp";
import palette from "@/assets/icons/palette.webp";
import rocket from "@/assets/icons/rocket.webp";

export type TierArtwork = "explorer" | "builder";

const TIER_BACKGROUNDS: Record<TierArtwork, { day: string; night: string }> = {
  explorer: { day: classroomDay, night: classroomNight },
  builder: { day: workshopDay, night: workshopNight },
};

/** The tier's room, picked by the resolved theme. Night art is only used in dark mode. */
export function useTierBackground(tier: TierArtwork): string {
  const { resolved } = useTheme();
  return TIER_BACKGROUNDS[tier][resolved === "dark" ? "night" : "day"];
}

/** Full-bleed room behind the front door. The scrim starts at 65%, so text keeps contrast. */
export function FrontDoorBackdrop({ tier }: { tier: TierArtwork }) {
  const src = useTierBackground(tier);
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      <img
        src={src}
        alt=""
        className="size-full object-cover"
        style={{ objectPosition: "center 42%" }}
        decoding="async"
        fetchPriority="high"
        draggable={false}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-background/85 via-background/65 to-background/90" />
    </div>
  );
}

export type MascotMood = "hi" | "happy" | "smile";

const MASCOT_SRC: Record<MascotMood, string> = {
  hi: robotHi,
  happy: robotHappy,
  smile: robotSmile,
};

const MASCOT_LABELS: Record<MascotMood, string> = {
  hi: "Byte waving hello",
  happy: "Byte cheering",
  smile: "Byte thinking",
};

export function Mascot({
  mood = "hi",
  className,
  label,
  decorative = true,
  priority = false,
}: {
  mood?: MascotMood;
  className?: string;
  /** Alt text when the mascot carries meaning; omit for decoration. */
  label?: string;
  decorative?: boolean;
  priority?: boolean;
}) {
  return (
    <img
      src={MASCOT_SRC[mood]}
      alt={decorative ? "" : (label ?? MASCOT_LABELS[mood])}
      aria-hidden={decorative ? true : undefined}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      fetchPriority={priority ? "high" : undefined}
      draggable={false}
      className={cn("shrink-0 select-none object-contain", className)}
    />
  );
}

const ICONS = {
  beaker,
  gem,
  lightbulb,
  magnifier,
  medal,
  notebook,
  palette,
  rocket,
} as const;

export type ArtIconName = keyof typeof ICONS;

export function ArtIcon({
  name,
  className,
  label,
}: {
  name: ArtIconName;
  className?: string;
  /** Alt text when the icon carries meaning; omit for decoration. */
  label?: string;
}) {
  const decorative = !label;
  return (
    <img
      src={ICONS[name]}
      alt={label ?? ""}
      aria-hidden={decorative ? true : undefined}
      loading="lazy"
      decoding="async"
      draggable={false}
      className={cn("select-none object-contain", className)}
    />
  );
}

/** A section identity icon on a soft tile; the heading text always names it too. */
export function SectionArt({
  name,
  tone = "bg-secondary",
  className,
}: {
  name: ArtIconName;
  tone?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "flex size-12 shrink-0 items-center justify-center rounded-2xl",
        tone,
        className,
      )}
      aria-hidden
    >
      <ArtIcon name={name} className="size-9" />
    </span>
  );
}
