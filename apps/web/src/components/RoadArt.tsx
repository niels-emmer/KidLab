import * as React from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { ROAD_ART, type RoadArtShape } from "@/assets/road/art";
import { RoadPoster } from "@/components/RoadPoster";

/**
 * Renderer for the P2 art registry. Art is inline SVG (themeable through the
 * accent tokens), so there is no network request, no external font and no
 * image or text node. A missing key always falls back to the local
 * `RoadPoster`, never a broken box.
 */

export function hasRoadArt(artKey: string): boolean {
  return Boolean(ROAD_ART[artKey]);
}

function Shape({ shape }: { shape: RoadArtShape }) {
  const stroke = shape.stroke
    ? {
        stroke: shape.stroke,
        strokeWidth: shape.strokeWidth ?? 3,
        strokeLinecap: "round" as const,
        strokeLinejoin: "round" as const,
      }
    : {};
  const fill = { fill: shape.fill ?? "none" };
  const opacity = shape.opacity !== undefined ? { opacity: shape.opacity } : {};
  const dash = "dash" in shape && shape.dash ? { strokeDasharray: shape.dash } : {};

  switch (shape.type) {
    case "path":
      return <path d={shape.d} {...fill} {...stroke} {...opacity} {...dash} />;
    case "circle":
      return <circle cx={shape.cx} cy={shape.cy} r={shape.r} {...fill} {...stroke} {...opacity} />;
    case "ellipse":
      return <ellipse cx={shape.cx} cy={shape.cy} rx={shape.rx} ry={shape.ry} {...fill} {...stroke} {...opacity} />;
    case "rect":
      return (
        <rect
          x={shape.x}
          y={shape.y}
          width={shape.width}
          height={shape.height}
          rx={shape.rx}
          {...fill}
          {...stroke}
          {...opacity}
        />
      );
    case "line":
      return <line x1={shape.x1} y1={shape.y1} x2={shape.x2} y2={shape.y2} {...stroke} {...opacity} />;
    case "polyline":
      return <polyline points={shape.points} {...fill} {...stroke} {...opacity} {...dash} />;
    case "polygon":
      return <polygon points={shape.points} {...fill} {...stroke} {...opacity} />;
    default:
      return null;
  }
}

export function RoadArt({
  artKey,
  className,
  decorative = false,
  ratio,
  fallbackIcon,
  fallbackAccent = "sky",
  fallbackLabel,
  fallbackCaption,
  fallbackRatio,
}: {
  artKey: string;
  className?: string;
  /** Decorative art is hidden from assistive tech; meaningful art is role="img". */
  decorative?: boolean;
  /** CSS aspect-ratio override; defaults from the key type. */
  ratio?: string;
  fallbackIcon: LucideIcon;
  fallbackAccent?: string;
  fallbackLabel: string;
  fallbackCaption?: React.ReactNode;
  fallbackRatio?: string;
}) {
  const art = ROAD_ART[artKey];
  if (!art) {
    return (
      <RoadPoster
        icon={fallbackIcon}
        accent={fallbackAccent}
        label={fallbackLabel}
        caption={fallbackCaption}
        ratio={fallbackRatio ?? ratio}
        className={className}
      />
    );
  }

  const isBadge = artKey.startsWith("status/");
  const isBanner = artKey.startsWith("chapter/");
  const aspect = ratio ?? (isBadge ? "1 / 1" : isBanner ? "3 / 1" : "16 / 9");

  return (
    <div
      className={cn(
        "relative isolate overflow-hidden rounded-2xl border-[3px] border-border bg-card shadow-[0_4px_0_hsl(var(--secondary))]",
        className,
      )}
      style={{ aspectRatio: aspect }}
    >
      <svg
        viewBox={art.viewBox}
        role={decorative ? undefined : "img"}
        aria-label={decorative ? undefined : art.alt}
        aria-hidden={decorative ? true : undefined}
        focusable="false"
        preserveAspectRatio={isBadge ? "xMidYMid meet" : "xMidYMid slice"}
        className="size-full"
      >
        {art.shapes.map((shape, index) => (
          <Shape key={index} shape={shape} />
        ))}
      </svg>
    </div>
  );
}
