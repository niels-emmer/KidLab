/**
 * Road to Coding art registry — P2b (complete).
 *
 * Art is **data**, not files: each key maps to an accessible description, a
 * viewBox and a small list of rounded SVG shapes. The renderer
 * (`components/RoadArt.tsx`) turns that into inline SVG, so the art is local,
 * themeable through the app's accent tokens (`hsl(var(--accent-*))`), and has no
 * network or font dependency.
 *
 * Key convention (docs/ROAD-ART.md):
 *   lesson/<slug>   chapter/<slug>   status/<id>
 *
 * Every key in the road map now has real art. `npm --prefix apps/web run
 * check:art` fails if any chapter, lesson or status is missing, and still
 * enforces the style rules (palette, alt, no text/image, no remote reference).
 * `RoadPoster` remains the deliberate-missing-key fallback.
 */

export type RoadArtShape =
  | { type: 'path'; d: string; fill?: string; stroke?: string; strokeWidth?: number; opacity?: number; dash?: string }
  | { type: 'circle'; cx: number; cy: number; r: number; fill?: string; stroke?: string; strokeWidth?: number; opacity?: number }
  | { type: 'ellipse'; cx: number; cy: number; rx: number; ry: number; fill?: string; stroke?: string; strokeWidth?: number; opacity?: number }
  | { type: 'rect'; x: number; y: number; width: number; height: number; rx?: number; fill?: string; stroke?: string; strokeWidth?: number; opacity?: number }
  | { type: 'line'; x1: number; y1: number; x2: number; y2: number; fill?: string; stroke?: string; strokeWidth?: number; opacity?: number }
  | { type: 'polyline'; points: string; fill?: string; stroke?: string; strokeWidth?: number; opacity?: number; dash?: string }
  | { type: 'polygon'; points: string; fill?: string; stroke?: string; strokeWidth?: number; opacity?: number };

export interface RoadArtDefinition {
  /** Meaningful alt text. The art itself never contains words. */
  alt: string;
  /** Heroes 1600x900, banners 1200x400, badges 256x256. */
  viewBox: string;
  shapes: RoadArtShape[];
}

const C = {
  sky: 'hsl(var(--accent-sky))',
  skySoft: 'hsl(var(--accent-sky-soft))',
  mint: 'hsl(var(--accent-mint))',
  mintSoft: 'hsl(var(--accent-mint-soft))',
  grape: 'hsl(var(--accent-grape))',
  grapeSoft: 'hsl(var(--accent-grape-soft))',
  sunshine: 'hsl(var(--accent-sunshine))',
  sunshineSoft: 'hsl(var(--accent-sunshine-soft))',
  coral: 'hsl(var(--accent-coral))',
  coralSoft: 'hsl(var(--accent-coral-soft))',
  bubblegum: 'hsl(var(--accent-bubblegum))',
  bubblegumSoft: 'hsl(var(--accent-bubblegum-soft))',
  card: 'hsl(var(--card))',
  ink: 'hsl(var(--card-foreground))',
  border: 'hsl(var(--border))',
} as const;

const heroBg = (fill: string): RoadArtShape => ({ type: 'rect', x: 0, y: 0, width: 1600, height: 900, rx: 44, fill });
const bannerBg = (fill: string): RoadArtShape => ({ type: 'rect', x: 0, y: 0, width: 1200, height: 400, rx: 28, fill });

/** A grid of faint guide lines (turtle lessons). */
function grid(w: number, h: number, step: number, stroke: string): RoadArtShape[] {
  const shapes: RoadArtShape[] = [];
  for (let x = step; x < w; x += step) {
    shapes.push({ type: 'line', x1: x, y1: 0, x2: x, y2: h, stroke, strokeWidth: 2, opacity: 0.2 });
  }
  for (let y = step; y < h; y += step) {
    shapes.push({ type: 'line', x1: 0, y1: y, x2: w, y2: y, stroke, strokeWidth: 2, opacity: 0.2 });
  }
  return shapes;
}

/** Sun rays around (cx, cy) between radii r1 and r2. */
function rays(cx: number, cy: number, r1: number, r2: number, stroke: string, count = 8, width = 8): RoadArtShape[] {
  const shapes: RoadArtShape[] = [];
  for (let i = 0; i < count; i += 1) {
    const angle = (Math.PI * 2 * i) / count;
    shapes.push({
      type: 'line',
      x1: cx + Math.cos(angle) * r1,
      y1: cy + Math.sin(angle) * r1,
      x2: cx + Math.cos(angle) * r2,
      y2: cy + Math.sin(angle) * r2,
      stroke,
      strokeWidth: width,
    });
  }
  return shapes;
}

/** SVG polygon points for a star. */
function star(cx: number, cy: number, outer: number, inner: number, points = 5): string {
  const out: string[] = [];
  for (let i = 0; i < points * 2; i += 1) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = (Math.PI / points) * i - Math.PI / 2;
    out.push(`${(cx + radius * Math.cos(angle)).toFixed(1)},${(cy + radius * Math.sin(angle)).toFixed(1)}`);
  }
  return out.join(' ');
}

/** Arrowhead polygon points at (x, y), pointing along (dx, dy). */
function arrowHead(x: number, y: number, dx: number, dy: number, size = 28): string {
  const length = Math.hypot(dx, dy) || 1;
  const ux = dx / length;
  const uy = dy / length;
  const px = -uy;
  const py = ux;
  const bx = x - ux * size;
  const by = y - uy * size;
  return `${x},${y} ${bx + px * size * 0.6},${by + py * size * 0.6} ${bx - px * size * 0.6},${by - py * size * 0.6}`;
}

/** A line + arrowhead pair. */
function arrow(x1: number, y1: number, x2: number, y2: number, color: string, width = 14, head = 26): RoadArtShape[] {
  return [
    { type: 'line', x1, y1, x2, y2, stroke: color, strokeWidth: width },
    { type: 'polygon', points: arrowHead(x2, y2, x2 - x1, y2 - y1, head), fill: color },
  ];
}

function checkMark(x: number, y: number, size: number, stroke: string, width = 10): RoadArtShape {
  return { type: 'path', d: `M${x} ${y} L${x + size * 0.35} ${y + size * 0.45} L${x + size} ${y - size * 0.4}`, fill: 'none', stroke, strokeWidth: width };
}

function crossMark(x: number, y: number, size: number, stroke: string, width = 10): RoadArtShape {
  return { type: 'path', d: `M${x} ${y} L${x + size} ${y + size} M${x + size} ${y} L${x} ${y + size}`, fill: 'none', stroke, strokeWidth: width };
}

/** A cog: circle + radiating teeth. */
function gear(cx: number, cy: number, r: number, fill: string, stroke: string, teeth = 8): RoadArtShape[] {
  const shapes: RoadArtShape[] = [{ type: 'circle', cx, cy, r, fill, stroke, strokeWidth: 5 }];
  for (let i = 0; i < teeth; i += 1) {
    const angle = (Math.PI * 2 * i) / teeth;
    shapes.push({
      type: 'line',
      x1: cx + Math.cos(angle) * r,
      y1: cy + Math.sin(angle) * r,
      x2: cx + Math.cos(angle) * (r + 16),
      y2: cy + Math.sin(angle) * (r + 16),
      stroke,
      strokeWidth: 12,
    });
  }
  return shapes;
}

function magnifier(cx: number, cy: number, r: number, stroke: string, width = 10): RoadArtShape[] {
  return [
    { type: 'circle', cx, cy, r, fill: C.card, stroke, strokeWidth: width },
    { type: 'line', x1: cx + r * 0.7, y1: cy + r * 0.7, x2: cx + r * 1.35, y2: cy + r * 1.35, stroke, strokeWidth: width + 4 },
  ];
}

function badgeBase(accent: string, soft: string): RoadArtShape[] {
  return [
    { type: 'circle', cx: 128, cy: 128, r: 120, fill: soft, stroke: accent, strokeWidth: 8 },
    { type: 'circle', cx: 128, cy: 128, r: 98, fill: 'none', stroke: C.card, strokeWidth: 4, opacity: 0.8 },
  ];
}

export const ROAD_ART: Record<string, RoadArtDefinition> = {
  /* ------------------------------------------------------------------ */
  /* Chapter banners (6)                                                 */
  /* ------------------------------------------------------------------ */
  'chapter/wake-up-robot': {
    alt: 'A friendly robot wakes up beside a rising sun.',
    viewBox: '0 0 1200 400',
    shapes: [
      bannerBg(C.skySoft),
      { type: 'path', d: 'M0 338 Q300 312 600 332 T1200 330', fill: 'none', stroke: C.sky, strokeWidth: 10, opacity: 0.55 },
      { type: 'circle', cx: 180, cy: 150, r: 58, fill: C.sunshine },
      ...rays(180, 150, 76, 102, C.sunshine, 8, 10),
      { type: 'ellipse', cx: 430, cy: 108, rx: 58, ry: 26, fill: C.card, opacity: 0.85 },
      { type: 'ellipse', cx: 486, cy: 116, rx: 40, ry: 20, fill: C.card, opacity: 0.75 },
      { type: 'ellipse', cx: 1080, cy: 90, rx: 46, ry: 20, fill: C.card, opacity: 0.7 },
      { type: 'rect', x: 760, y: 170, width: 240, height: 160, rx: 38, fill: C.card, stroke: C.ink, strokeWidth: 5 },
      { type: 'rect', x: 805, y: 85, width: 150, height: 108, rx: 30, fill: C.card, stroke: C.ink, strokeWidth: 5 },
      { type: 'line', x1: 880, y1: 85, x2: 880, y2: 55, stroke: C.ink, strokeWidth: 5 },
      { type: 'circle', cx: 880, cy: 45, r: 11, fill: C.coral, stroke: C.ink, strokeWidth: 4 },
      { type: 'circle', cx: 846, cy: 136, r: 10, fill: C.ink },
      { type: 'circle', cx: 914, cy: 136, r: 10, fill: C.ink },
      { type: 'path', d: 'M856 160 Q880 178 904 160', fill: 'none', stroke: C.ink, strokeWidth: 5 },
      { type: 'circle', cx: 880, cy: 242, r: 30, fill: C.mintSoft, stroke: C.ink, strokeWidth: 4 },
      { type: 'line', x1: 880, y1: 224, x2: 880, y2: 242, stroke: C.mint, strokeWidth: 7 },
      { type: 'path', d: 'M864 234 A20 20 0 1 0 896 234', fill: 'none', stroke: C.mint, strokeWidth: 7 },
      { type: 'rect', x: 726, y: 198, width: 34, height: 92, rx: 17, fill: C.sky, stroke: C.ink, strokeWidth: 4 },
      { type: 'rect', x: 1000, y: 198, width: 34, height: 92, rx: 17, fill: C.sky, stroke: C.ink, strokeWidth: 4 },
      { type: 'rect', x: 806, y: 330, width: 46, height: 30, rx: 14, fill: C.coral, stroke: C.ink, strokeWidth: 4 },
      { type: 'rect', x: 908, y: 330, width: 46, height: 30, rx: 14, fill: C.coral, stroke: C.ink, strokeWidth: 4 },
      { type: 'polygon', points: star(1060, 150, 24, 10, 4), fill: C.sunshine },
      { type: 'polygon', points: star(1110, 208, 14, 6, 4), fill: C.sunshine, opacity: 0.8 },
    ],
  },

  'chapter/lines-and-boxes': {
    alt: 'Stepping stones lead to a browser page made of nested boxes.',
    viewBox: '0 0 1200 400',
    shapes: [
      bannerBg(C.mintSoft),
      { type: 'rect', x: 80, y: 280, width: 120, height: 50, rx: 18, fill: C.mint },
      { type: 'rect', x: 240, y: 240, width: 120, height: 50, rx: 18, fill: C.mint },
      { type: 'rect', x: 400, y: 200, width: 120, height: 50, rx: 18, fill: C.mint },
      ...arrow(180, 330, 230, 300, C.coral, 8, 16),
      ...arrow(340, 290, 390, 260, C.coral, 8, 16),
      ...arrow(500, 250, 590, 220, C.coral, 8, 18),
      { type: 'rect', x: 630, y: 70, width: 470, height: 270, rx: 24, fill: C.card, stroke: C.ink, strokeWidth: 6 },
      { type: 'line', x1: 630, y1: 128, x2: 1100, y2: 128, stroke: C.ink, strokeWidth: 4, opacity: 0.35 },
      { type: 'circle', cx: 670, cy: 100, r: 7, fill: C.coral },
      { type: 'circle', cx: 694, cy: 100, r: 7, fill: C.sunshine },
      { type: 'circle', cx: 718, cy: 100, r: 7, fill: C.mint },
      { type: 'rect', x: 670, y: 158, width: 170, height: 130, rx: 16, fill: C.sky, stroke: C.ink, strokeWidth: 4 },
      { type: 'rect', x: 880, y: 158, width: 180, height: 62, rx: 14, fill: C.mint, stroke: C.ink, strokeWidth: 4 },
      { type: 'rect', x: 880, y: 242, width: 180, height: 46, rx: 14, fill: C.sunshine, stroke: C.ink, strokeWidth: 4 },
    ],
  },

  'chapter/think-in-rules': {
    alt: 'A signpost with a check and a cross: if this, then that, or else.',
    viewBox: '0 0 1200 400',
    shapes: [
      bannerBg(C.grapeSoft),
      { type: 'rect', x: 586, y: 120, width: 28, height: 230, rx: 14, fill: C.card, stroke: C.ink, strokeWidth: 5 },
      { type: 'polygon', points: '380,150 600,150 640,190 600,230 380,230', fill: C.card, stroke: C.ink, strokeWidth: 5 },
      { type: 'polygon', points: '820,230 600,230 560,270 600,310 820,310', fill: C.card, stroke: C.ink, strokeWidth: 5 },
      { type: 'circle', cx: 300, cy: 110, r: 44, fill: C.mintSoft, stroke: C.mint, strokeWidth: 7 },
      checkMark(280, 112, 40, C.mint, 8),
      { type: 'circle', cx: 900, cy: 110, r: 44, fill: C.coralSoft, stroke: C.coral, strokeWidth: 7 },
      crossMark(884, 94, 32, C.coral, 8),
    ],
  },

  'chapter/make-it-move': {
    alt: 'A click, a loop arrow and a jar of remembered marbles.',
    viewBox: '0 0 1200 400',
    shapes: [
      bannerBg(C.sunshineSoft),
      { type: 'polygon', points: '170,170 170,300 220,256 258,330 282,318 246,246 314,246', fill: C.card, stroke: C.ink, strokeWidth: 5 },
      { type: 'circle', cx: 200, cy: 150, r: 34, fill: 'none', stroke: C.sunshine, strokeWidth: 6 },
      { type: 'circle', cx: 200, cy: 150, r: 58, fill: 'none', stroke: C.sunshine, strokeWidth: 6, opacity: 0.6 },
      { type: 'path', d: 'M560 270 A90 90 0 1 1 680 300', fill: 'none', stroke: C.mint, strokeWidth: 14 },
      { type: 'polygon', points: arrowHead(680, 300, 0.4, 1, 26), fill: C.mint },
      { type: 'rect', x: 880, y: 120, width: 180, height: 200, rx: 28, fill: C.card, stroke: C.ink, strokeWidth: 6, opacity: 0.85 },
      { type: 'rect', x: 872, y: 100, width: 196, height: 34, rx: 14, fill: C.sunshine, stroke: C.ink, strokeWidth: 5 },
      { type: 'circle', cx: 930, cy: 240, r: 18, fill: C.coral },
      { type: 'circle', cx: 975, cy: 275, r: 22, fill: C.mint },
      { type: 'circle', cx: 1015, cy: 230, r: 16, fill: C.grape },
    ],
  },

  'chapter/build-real-things': {
    alt: 'A page with a button, a game controller and a bug under a magnifier.',
    viewBox: '0 0 1200 400',
    shapes: [
      bannerBg(C.coralSoft),
      { type: 'rect', x: 70, y: 80, width: 380, height: 240, rx: 22, fill: C.card, stroke: C.ink, strokeWidth: 6 },
      { type: 'line', x1: 70, y1: 132, x2: 450, y2: 132, stroke: C.ink, strokeWidth: 4, opacity: 0.3 },
      { type: 'rect', x: 250, y: 190, width: 150, height: 62, rx: 18, fill: C.coral, stroke: C.ink, strokeWidth: 5 },
      { type: 'polygon', points: '420,250 420,300 440,280 456,314 470,306 454,274 482,270', fill: C.card, stroke: C.ink, strokeWidth: 4 },
      { type: 'rect', x: 540, y: 170, width: 270, height: 120, rx: 54, fill: C.card, stroke: C.ink, strokeWidth: 6 },
      { type: 'circle', cx: 610, cy: 230, r: 22, fill: C.coral, stroke: C.ink, strokeWidth: 4 },
      { type: 'circle', cx: 690, cy: 230, r: 10, fill: C.mint, stroke: C.ink, strokeWidth: 3 },
      { type: 'circle', cx: 720, cy: 210, r: 10, fill: C.sunshine, stroke: C.ink, strokeWidth: 3 },
      { type: 'circle', cx: 720, cy: 250, r: 10, fill: C.sky, stroke: C.ink, strokeWidth: 3 },
      { type: 'circle', cx: 950, cy: 220, r: 44, fill: C.grape, stroke: C.ink, strokeWidth: 5 },
      { type: 'circle', cx: 950, cy: 170, r: 22, fill: C.grape, stroke: C.ink, strokeWidth: 4 },
      { type: 'line', x1: 906, y1: 196, x2: 870, y2: 176, stroke: C.ink, strokeWidth: 5 },
      { type: 'line', x1: 906, y1: 244, x2: 870, y2: 264, stroke: C.ink, strokeWidth: 5 },
      { type: 'line', x1: 994, y1: 196, x2: 1030, y2: 176, stroke: C.ink, strokeWidth: 5 },
      { type: 'line', x1: 994, y1: 244, x2: 1030, y2: 264, stroke: C.ink, strokeWidth: 5 },
      ...magnifier(1000, 220, 70, C.coral, 9),
    ],
  },

  'chapter/teach-the-machine': {
    alt: 'A robot teaches with a megaphone, a pattern and a checklist.',
    viewBox: '0 0 1200 400',
    shapes: [
      bannerBg(C.bubblegumSoft),
      { type: 'rect', x: 150, y: 170, width: 190, height: 130, rx: 34, fill: C.card, stroke: C.ink, strokeWidth: 6 },
      { type: 'rect', x: 190, y: 90, width: 110, height: 90, rx: 26, fill: C.card, stroke: C.ink, strokeWidth: 6 },
      { type: 'circle', cx: 222, cy: 132, r: 9, fill: C.ink },
      { type: 'circle', cx: 268, cy: 132, r: 9, fill: C.ink },
      { type: 'line', x1: 245, y1: 90, x2: 245, y2: 62, stroke: C.ink, strokeWidth: 5 },
      { type: 'circle', cx: 245, cy: 52, r: 10, fill: C.bubblegum, stroke: C.ink, strokeWidth: 4 },
      { type: 'polygon', points: '470,170 660,110 660,290 470,230', fill: C.bubblegum, stroke: C.ink, strokeWidth: 6 },
      { type: 'rect', x: 420, y: 180, width: 58, height: 60, rx: 18, fill: C.card, stroke: C.ink, strokeWidth: 5 },
      { type: 'path', d: 'M690 160 Q730 200 690 240', fill: 'none', stroke: C.bubblegum, strokeWidth: 8 },
      { type: 'path', d: 'M730 130 Q790 200 730 270', fill: 'none', stroke: C.bubblegum, strokeWidth: 8, opacity: 0.7 },
      { type: 'circle', cx: 900, cy: 170, r: 80, fill: C.card, stroke: C.grape, strokeWidth: 6 },
      { type: 'circle', cx: 870, cy: 150, r: 7, fill: C.grape },
      { type: 'circle', cx: 930, cy: 150, r: 7, fill: C.grape },
      { type: 'circle', cx: 900, cy: 200, r: 7, fill: C.grape },
      { type: 'line', x1: 870, y1: 150, x2: 900, y2: 200, stroke: C.grape, strokeWidth: 4 },
      { type: 'line', x1: 930, y1: 150, x2: 900, y2: 200, stroke: C.grape, strokeWidth: 4 },
      { type: 'rect', x: 1010, y: 170, width: 140, height: 120, rx: 16, fill: C.card, stroke: C.ink, strokeWidth: 5 },
      checkMark(1030, 200, 28, C.mint, 6),
      checkMark(1030, 240, 28, C.mint, 6),
      checkMark(1030, 280, 28, C.mint, 6),
    ],
  },

  /* ------------------------------------------------------------------ */
  /* Lesson heroes (19)                                                  */
  /* ------------------------------------------------------------------ */
  'lesson/rules-around-you': {
    alt: 'A rule card shows a sun and an arrow to an open door, with a cat walking outside: when the sun is up, the cat goes out.',
    viewBox: '0 0 1600 900',
    shapes: [
      heroBg(C.skySoft),
      { type: 'path', d: 'M0 762 Q400 730 800 750 T1600 748', fill: 'none', stroke: C.sky, strokeWidth: 10, opacity: 0.55 },
      { type: 'rect', x: 330, y: 190, width: 920, height: 440, rx: 48, fill: C.card, stroke: C.ink, strokeWidth: 6 },
      { type: 'circle', cx: 560, cy: 390, r: 62, fill: C.sunshine },
      ...rays(560, 390, 80, 108, C.sunshine, 8, 9),
      { type: 'line', x1: 680, y1: 430, x2: 900, y2: 430, stroke: C.coral, strokeWidth: 16 },
      { type: 'polygon', points: arrowHead(900, 430, 1, 0, 30), fill: C.coral },
      { type: 'rect', x: 990, y: 300, width: 160, height: 280, rx: 16, fill: C.skySoft, stroke: C.ink, strokeWidth: 6 },
      { type: 'circle', cx: 1122, cy: 445, r: 9, fill: C.ink },
      { type: 'ellipse', cx: 1268, cy: 640, rx: 86, ry: 52, fill: C.grape, stroke: C.ink, strokeWidth: 5 },
      { type: 'circle', cx: 1352, cy: 586, r: 46, fill: C.grape, stroke: C.ink, strokeWidth: 5 },
      { type: 'polygon', points: '1322,552 1330,508 1354,540', fill: C.grape, stroke: C.ink, strokeWidth: 4 },
      { type: 'polygon', points: '1360,540 1384,512 1386,556', fill: C.grape, stroke: C.ink, strokeWidth: 4 },
      { type: 'circle', cx: 1342, cy: 580, r: 5, fill: C.card },
      { type: 'circle', cx: 1368, cy: 580, r: 5, fill: C.card },
      { type: 'path', d: 'M1190 636 Q1140 610 1120 660', fill: 'none', stroke: C.grape, strokeWidth: 12 },
      { type: 'line', x1: 1230, y1: 682, x2: 1230, y2: 712, stroke: C.ink, strokeWidth: 8 },
      { type: 'line', x1: 1290, y1: 682, x2: 1290, y2: 712, stroke: C.ink, strokeWidth: 8 },
      { type: 'ellipse', cx: 220, cy: 706, rx: 44, ry: 30, fill: C.coral, stroke: C.ink, strokeWidth: 4 },
      { type: 'circle', cx: 258, cy: 690, r: 22, fill: C.coral, stroke: C.ink, strokeWidth: 4 },
      { type: 'circle', cx: 248, cy: 674, r: 10, fill: C.coral, stroke: C.ink, strokeWidth: 3 },
      { type: 'circle', cx: 262, cy: 684, r: 3, fill: C.ink },
      { type: 'path', d: 'M176 706 Q144 690 150 664', fill: 'none', stroke: C.coral, strokeWidth: 6 },
      { type: 'ellipse', cx: 300, cy: 120, rx: 64, ry: 26, fill: C.card, opacity: 0.85 },
      { type: 'ellipse', cx: 360, cy: 128, rx: 44, ry: 20, fill: C.card, opacity: 0.75 },
      { type: 'polygon', points: star(1460, 160, 22, 9, 4), fill: C.sunshine, opacity: 0.9 },
    ],
  },

  'lesson/turtle-first-steps': {
    alt: 'A turtle on a grid follows forward and turn commands along a dashed path to a star.',
    viewBox: '0 0 1600 900',
    shapes: [
      heroBg(C.mintSoft),
      ...grid(1600, 900, 100, C.ink),
      { type: 'rect', x: 140, y: 250, width: 190, height: 92, rx: 22, fill: C.card, stroke: C.ink, strokeWidth: 5 },
      { type: 'line', x1: 180, y1: 296, x2: 282, y2: 296, stroke: C.coral, strokeWidth: 12 },
      { type: 'polygon', points: arrowHead(292, 296, 1, 0, 22), fill: C.coral },
      { type: 'rect', x: 140, y: 390, width: 190, height: 92, rx: 22, fill: C.card, stroke: C.ink, strokeWidth: 5 },
      { type: 'path', d: 'M190 448 Q190 416 224 416 Q258 416 258 446', fill: 'none', stroke: C.grape, strokeWidth: 12 },
      { type: 'polygon', points: arrowHead(258, 446, 0, 1, 22), fill: C.grape },
      { type: 'ellipse', cx: 360, cy: 654, rx: 96, ry: 66, fill: C.mint, stroke: C.ink, strokeWidth: 6 },
      { type: 'circle', cx: 360, cy: 648, r: 54, fill: C.mintSoft, stroke: C.ink, strokeWidth: 5 },
      { type: 'circle', cx: 458, cy: 618, r: 36, fill: C.mint, stroke: C.ink, strokeWidth: 5 },
      { type: 'circle', cx: 472, cy: 607, r: 6, fill: C.ink },
      { type: 'circle', cx: 304, cy: 704, r: 16, fill: C.mint, stroke: C.ink, strokeWidth: 4 },
      { type: 'circle', cx: 416, cy: 704, r: 16, fill: C.mint, stroke: C.ink, strokeWidth: 4 },
      { type: 'circle', cx: 312, cy: 602, r: 16, fill: C.mint, stroke: C.ink, strokeWidth: 4 },
      { type: 'circle', cx: 408, cy: 596, r: 16, fill: C.mint, stroke: C.ink, strokeWidth: 4 },
      { type: 'polygon', points: '266,654 232,642 264,676', fill: C.mint, stroke: C.ink, strokeWidth: 4 },
      { type: 'polyline', points: '480,620 720,400 1080,400 1180,270', fill: 'none', stroke: C.coral, strokeWidth: 10, dash: '14 16' },
      { type: 'polygon', points: arrowHead(720, 400, 0, -1, 26), fill: C.coral },
      { type: 'polygon', points: arrowHead(1080, 400, 1, 0, 26), fill: C.coral },
      { type: 'polygon', points: arrowHead(1180, 270, 1, -1, 26), fill: C.coral },
      { type: 'polygon', points: star(1240, 230, 64, 28, 5), fill: C.sunshine, stroke: C.ink, strokeWidth: 5 },
      { type: 'polygon', points: star(1420, 160, 18, 8, 4), fill: C.sunshine, opacity: 0.85 },
    ],
  },

  'lesson/turtle-repeat': {
    alt: 'A turtle walks the same square path again and again, while a repeat loop circles in the middle.',
    viewBox: '0 0 1600 900',
    shapes: [
      heroBg(C.grapeSoft),
      { type: 'path', d: 'M520 690 L520 320 Q520 280 560 280 L1080 280 Q1120 280 1120 320 L1120 690 Q1120 730 1080 730 L560 730 Q520 730 520 690', fill: 'none', stroke: C.coral, strokeWidth: 16 },
      { type: 'polygon', points: arrowHead(520, 430, 0, -1, 26), fill: C.coral },
      { type: 'polygon', points: arrowHead(820, 280, 1, 0, 26), fill: C.coral },
      { type: 'polygon', points: arrowHead(1120, 560, 0, 1, 26), fill: C.coral },
      { type: 'polygon', points: arrowHead(820, 730, -1, 0, 26), fill: C.coral },
      { type: 'path', d: 'M900 430 A120 120 0 1 1 840 610', fill: 'none', stroke: C.mint, strokeWidth: 14 },
      { type: 'polygon', points: arrowHead(840, 610, 0.4, 0.9, 30), fill: C.mint },
      { type: 'circle', cx: 520, cy: 600, r: 11, fill: C.mint, opacity: 0.85 },
      { type: 'circle', cx: 520, cy: 480, r: 11, fill: C.mint, opacity: 0.85 },
      { type: 'circle', cx: 660, cy: 280, r: 11, fill: C.mint, opacity: 0.85 },
      { type: 'circle', cx: 980, cy: 280, r: 11, fill: C.mint, opacity: 0.85 },
      { type: 'circle', cx: 1120, cy: 430, r: 11, fill: C.mint, opacity: 0.85 },
      { type: 'circle', cx: 1120, cy: 620, r: 11, fill: C.mint, opacity: 0.85 },
      { type: 'circle', cx: 960, cy: 730, r: 11, fill: C.mint, opacity: 0.85 },
      { type: 'circle', cx: 660, cy: 730, r: 11, fill: C.mint, opacity: 0.85 },
      { type: 'ellipse', cx: 410, cy: 720, rx: 78, ry: 52, fill: C.mint, stroke: C.ink, strokeWidth: 5 },
      { type: 'circle', cx: 410, cy: 716, r: 42, fill: C.mintSoft, stroke: C.ink, strokeWidth: 4 },
      { type: 'circle', cx: 490, cy: 692, r: 28, fill: C.mint, stroke: C.ink, strokeWidth: 4 },
      { type: 'circle', cx: 502, cy: 684, r: 5, fill: C.ink },
      { type: 'circle', cx: 360, cy: 760, r: 12, fill: C.mint, stroke: C.ink, strokeWidth: 3 },
      { type: 'circle', cx: 452, cy: 760, r: 12, fill: C.mint, stroke: C.ink, strokeWidth: 3 },
      { type: 'polygon', points: star(1380, 200, 22, 9, 4), fill: C.sunshine, opacity: 0.9 },
    ],
  },

  'lesson/order-matters': {
    alt: "A sandwich's top slice floats out of order above the filling, with an arrow putting it back in place.",
    viewBox: '0 0 1600 900',
    shapes: [
      heroBg(C.mintSoft),
      { type: 'ellipse', cx: 800, cy: 730, rx: 330, ry: 54, fill: C.card, stroke: C.ink, strokeWidth: 5 },
      { type: 'rect', x: 600, y: 610, width: 400, height: 66, rx: 30, fill: C.sunshine, stroke: C.ink, strokeWidth: 5 },
      { type: 'path', d: 'M620 570 Q650 520 690 560 Q730 520 770 560 Q810 520 850 560 Q890 520 930 560 Q960 530 980 570 Z', fill: C.mint, stroke: C.ink, strokeWidth: 5 },
      { type: 'rect', x: 630, y: 500, width: 340, height: 44, rx: 16, fill: C.coral, stroke: C.ink, strokeWidth: 5 },
      { type: 'rect', x: 700, y: 300, width: 280, height: 56, rx: 26, fill: C.sunshine, stroke: C.ink, strokeWidth: 5 },
      { type: 'path', d: 'M980 330 C1080 360 1080 440 1010 480', fill: 'none', stroke: C.coral, strokeWidth: 14 },
      { type: 'polygon', points: arrowHead(1010, 480, -0.7, 0.7, 28), fill: C.coral },
      { type: 'line', x1: 700, y1: 300, x2: 640, y2: 240, stroke: C.ink, strokeWidth: 6, opacity: 0.3 },
      { type: 'polygon', points: star(1300, 240, 20, 8, 4), fill: C.sunshine, opacity: 0.9 },
    ],
  },

  'lesson/html-is-boxes': {
    alt: 'A browser page made of nested boxes: a header, a main column and a side box.',
    viewBox: '0 0 1600 900',
    shapes: [
      heroBg(C.skySoft),
      { type: 'rect', x: 250, y: 140, width: 1100, height: 640, rx: 34, fill: C.card, stroke: C.ink, strokeWidth: 6 },
      { type: 'line', x1: 250, y1: 214, x2: 1350, y2: 214, stroke: C.ink, strokeWidth: 4, opacity: 0.35 },
      { type: 'circle', cx: 300, cy: 177, r: 9, fill: C.coral },
      { type: 'circle', cx: 330, cy: 177, r: 9, fill: C.sunshine },
      { type: 'circle', cx: 360, cy: 177, r: 9, fill: C.mint },
      { type: 'rect', x: 330, y: 260, width: 940, height: 110, rx: 20, fill: C.sky, stroke: C.ink, strokeWidth: 5 },
      { type: 'rect', x: 330, y: 410, width: 580, height: 310, rx: 20, fill: C.mint, stroke: C.ink, strokeWidth: 5 },
      { type: 'rect', x: 960, y: 410, width: 310, height: 310, rx: 20, fill: C.sunshine, stroke: C.ink, strokeWidth: 5 },
      { type: 'rect', x: 380, y: 460, width: 220, height: 80, rx: 14, fill: C.card, stroke: C.ink, strokeWidth: 4 },
      { type: 'rect', x: 380, y: 570, width: 220, height: 80, rx: 14, fill: C.card, stroke: C.ink, strokeWidth: 4 },
      { type: 'polygon', points: '1170,650 1170,730 1200,700 1222,750 1242,740 1220,690 1260,686', fill: C.card, stroke: C.ink, strokeWidth: 4 },
    ],
  },

  'lesson/truth-and-rules': {
    alt: 'A balance scale weighs a true sentence against a false one.',
    viewBox: '0 0 1600 900',
    shapes: [
      heroBg(C.sunshineSoft),
      { type: 'line', x1: 800, y1: 270, x2: 800, y2: 730, stroke: C.ink, strokeWidth: 12 },
      { type: 'ellipse', cx: 800, cy: 740, rx: 190, ry: 26, fill: C.card, stroke: C.ink, strokeWidth: 6 },
      { type: 'line', x1: 430, y1: 300, x2: 1170, y2: 300, stroke: C.ink, strokeWidth: 12 },
      { type: 'line', x1: 430, y1: 300, x2: 360, y2: 430, stroke: C.ink, strokeWidth: 6 },
      { type: 'line', x1: 1170, y1: 300, x2: 1240, y2: 430, stroke: C.ink, strokeWidth: 6 },
      { type: 'ellipse', cx: 330, cy: 450, rx: 150, ry: 34, fill: C.card, stroke: C.ink, strokeWidth: 6 },
      { type: 'ellipse', cx: 1270, cy: 420, rx: 150, ry: 34, fill: C.card, stroke: C.ink, strokeWidth: 6 },
      { type: 'circle', cx: 330, cy: 360, r: 46, fill: C.mintSoft, stroke: C.mint, strokeWidth: 7 },
      checkMark(306, 362, 46, C.mint, 9),
      { type: 'circle', cx: 1270, cy: 330, r: 46, fill: C.coralSoft, stroke: C.coral, strokeWidth: 7 },
      crossMark(1248, 308, 44, C.coral, 9),
    ],
  },

  'lesson/when-then': {
    alt: 'One domino pushes the next: when the first falls, the second falls too.',
    viewBox: '0 0 1600 900',
    shapes: [
      heroBg(C.coralSoft),
      { type: 'rect', x: 430, y: 250, width: 200, height: 400, rx: 28, fill: C.card, stroke: C.ink, strokeWidth: 6 },
      { type: 'circle', cx: 530, cy: 330, r: 18, fill: C.coral },
      { type: 'circle', cx: 530, cy: 400, r: 18, fill: C.coral },
      { type: 'circle', cx: 530, cy: 470, r: 18, fill: C.coral },
      { type: 'polygon', points: '780,560 1080,470 1120,600 820,700', fill: C.card, stroke: C.ink, strokeWidth: 6 },
      { type: 'circle', cx: 900, cy: 560, r: 18, fill: C.grape },
      { type: 'circle', cx: 970, cy: 540, r: 18, fill: C.grape },
      { type: 'circle', cx: 1040, cy: 520, r: 18, fill: C.grape },
      { type: 'path', d: 'M650 500 Q720 500 780 560', fill: 'none', stroke: C.coral, strokeWidth: 16 },
      { type: 'polygon', points: arrowHead(780, 560, 0.6, 0.8, 30), fill: C.coral },
      { type: 'polygon', points: star(1280, 250, 24, 10, 4), fill: C.sunshine, opacity: 0.9 },
    ],
  },

  'lesson/otherwise': {
    alt: 'A fork in the road with one branch lit: if the first path is not taken, the other one is.',
    viewBox: '0 0 1600 900',
    shapes: [
      heroBg(C.grapeSoft),
      { type: 'path', d: 'M800 800 L800 560 L430 300', fill: 'none', stroke: C.ink, strokeWidth: 22, opacity: 0.35 },
      { type: 'path', d: 'M800 800 L800 560 L1170 300', fill: 'none', stroke: C.sunshine, strokeWidth: 22 },
      { type: 'path', d: 'M800 800 L800 560 L1170 300', fill: 'none', stroke: C.coral, strokeWidth: 8, dash: '18 18' },
      { type: 'polygon', points: '1170,300 1110,286 1128,346', fill: C.coral },
      { type: 'rect', x: 788, y: 540, width: 24, height: 170, rx: 12, fill: C.card, stroke: C.ink, strokeWidth: 5 },
      { type: 'polygon', points: '680,560 820,560 860,600 820,640 680,640', fill: C.card, stroke: C.ink, strokeWidth: 5 },
      { type: 'polygon', points: '920,560 780,560 740,600 780,640 920,640', fill: C.card, stroke: C.ink, strokeWidth: 5 },
      { type: 'circle', cx: 1170, cy: 300, r: 58, fill: C.sunshine, stroke: C.ink, strokeWidth: 5 },
      { type: 'polygon', points: star(1170, 300, 34, 15, 5), fill: C.card },
      { type: 'circle', cx: 800, cy: 800, r: 26, fill: C.coral, stroke: C.ink, strokeWidth: 5 },
    ],
  },

  'lesson/and-or-not': {
    alt: 'Three gate symbols: two circles overlap for AND, either circle for OR, and a slashed circle for NOT.',
    viewBox: '0 0 1600 900',
    shapes: [
      heroBg(C.skySoft),
      { type: 'circle', cx: 400, cy: 470, r: 170, fill: C.mintSoft, stroke: C.mint, strokeWidth: 10 },
      { type: 'circle', cx: 560, cy: 470, r: 170, fill: C.mintSoft, stroke: C.mint, strokeWidth: 10, opacity: 0.7 },
      { type: 'path', d: 'M480 620 A170 170 0 0 1 480 320 A170 170 0 0 1 480 620', fill: C.mint, opacity: 0.85 },
      checkMark(452, 480, 58, C.card, 12),
      { type: 'circle', cx: 770, cy: 470, r: 170, fill: C.skySoft, stroke: C.sky, strokeWidth: 10 },
      { type: 'circle', cx: 930, cy: 470, r: 170, fill: C.skySoft, stroke: C.sky, strokeWidth: 10, opacity: 0.7 },
      { type: 'circle', cx: 770, cy: 470, r: 80, fill: C.sky, opacity: 0.8 },
      { type: 'circle', cx: 930, cy: 470, r: 80, fill: C.sky, opacity: 0.8 },
      { type: 'circle', cx: 1280, cy: 470, r: 170, fill: C.sunshineSoft, stroke: C.sunshine, strokeWidth: 10 },
      { type: 'line', x1: 1160, y1: 590, x2: 1400, y2: 350, stroke: C.coral, strokeWidth: 18 },
    ],
  },

  'lesson/step-by-step': {
    alt: 'Three stepping stones in order, with a flag at the end.',
    viewBox: '0 0 1600 900',
    shapes: [
      heroBg(C.mintSoft),
      { type: 'rect', x: 240, y: 650, width: 240, height: 86, rx: 26, fill: C.card, stroke: C.mint, strokeWidth: 7 },
      { type: 'rect', x: 560, y: 520, width: 240, height: 86, rx: 26, fill: C.card, stroke: C.mint, strokeWidth: 7 },
      { type: 'rect', x: 880, y: 390, width: 240, height: 86, rx: 26, fill: C.card, stroke: C.mint, strokeWidth: 7 },
      { type: 'circle', cx: 300, cy: 693, r: 10, fill: C.coral },
      { type: 'circle', cx: 620, cy: 563, r: 10, fill: C.coral },
      { type: 'circle', cx: 650, cy: 563, r: 10, fill: C.coral },
      { type: 'circle', cx: 940, cy: 433, r: 10, fill: C.coral },
      { type: 'circle', cx: 970, cy: 433, r: 10, fill: C.coral },
      { type: 'circle', cx: 1000, cy: 433, r: 10, fill: C.coral },
      ...arrow(480, 700, 550, 575, C.sunshine, 10, 22),
      ...arrow(800, 570, 870, 445, C.sunshine, 10, 22),
      ...arrow(1120, 440, 1210, 330, C.sunshine, 10, 22),
      { type: 'line', x1: 1260, y1: 220, x2: 1260, y2: 390, stroke: C.ink, strokeWidth: 8 },
      { type: 'polygon', points: '1260,230 1400,275 1260,320', fill: C.coral, stroke: C.ink, strokeWidth: 4 },
      { type: 'polygon', points: star(1400, 150, 20, 8, 4), fill: C.sunshine, opacity: 0.9 },
    ],
  },

  'lesson/when-it-happens': {
    alt: 'A light switch with a spark: when the switch flips, something happens.',
    viewBox: '0 0 1600 900',
    shapes: [
      heroBg(C.sunshineSoft),
      { type: 'rect', x: 520, y: 220, width: 560, height: 480, rx: 44, fill: C.card, stroke: C.ink, strokeWidth: 7 },
      { type: 'rect', x: 730, y: 300, width: 140, height: 300, rx: 46, fill: C.sunshine, stroke: C.ink, strokeWidth: 6 },
      { type: 'polygon', points: '800,200 850,290 810,290 860,380 760,300 800,300', fill: C.coral, stroke: C.ink, strokeWidth: 4 },
      ...rays(800, 450, 190, 250, C.sunshine, 6, 9),
      { type: 'polygon', points: '1120,420 1120,540 1150,510 1180,570 1200,560 1170,500 1220,496', fill: C.card, stroke: C.ink, strokeWidth: 5 },
      { type: 'ellipse', cx: 800, cy: 760, rx: 280, ry: 24, fill: C.ink, opacity: 0.12 },
    ],
  },

  'lesson/again-and-again': {
    alt: 'A spiral of footprints loops around and around, like a repeat block.',
    viewBox: '0 0 1600 900',
    shapes: [
      heroBg(C.grapeSoft),
      { type: 'path', d: 'M800 760 C470 760 450 470 800 470 C1090 470 1090 250 800 250 C650 250 580 340 580 420', fill: 'none', stroke: C.mint, strokeWidth: 18 },
      { type: 'polygon', points: arrowHead(580, 420, -0.2, 1, 32), fill: C.mint },
      { type: 'circle', cx: 560, cy: 690, r: 12, fill: C.sunshine },
      { type: 'circle', cx: 610, cy: 600, r: 12, fill: C.sunshine },
      { type: 'circle', cx: 750, cy: 520, r: 12, fill: C.sunshine },
      { type: 'circle', cx: 920, cy: 500, r: 12, fill: C.sunshine },
      { type: 'circle', cx: 1020, cy: 400, r: 12, fill: C.sunshine },
      { type: 'circle', cx: 980, cy: 300, r: 12, fill: C.sunshine },
      { type: 'ellipse', cx: 820, cy: 620, rx: 70, ry: 46, fill: C.mint, stroke: C.ink, strokeWidth: 5 },
      { type: 'circle', cx: 890, cy: 596, r: 26, fill: C.mint, stroke: C.ink, strokeWidth: 4 },
      { type: 'circle', cx: 900, cy: 588, r: 5, fill: C.ink },
      { type: 'polygon', points: star(1360, 200, 22, 9, 4), fill: C.sunshine, opacity: 0.9 },
    ],
  },

  'lesson/remembering-things': {
    alt: 'A jar of remembered marbles, with one more being added and a counter beside it.',
    viewBox: '0 0 1600 900',
    shapes: [
      heroBg(C.coralSoft),
      { type: 'rect', x: 600, y: 300, width: 500, height: 440, rx: 70, fill: C.card, stroke: C.ink, strokeWidth: 8, opacity: 0.8 },
      { type: 'rect', x: 590, y: 250, width: 520, height: 52, rx: 20, fill: C.sunshine, stroke: C.ink, strokeWidth: 6 },
      { type: 'circle', cx: 700, cy: 620, r: 36, fill: C.mint },
      { type: 'circle', cx: 790, cy: 660, r: 42, fill: C.sunshine },
      { type: 'circle', cx: 890, cy: 610, r: 38, fill: C.grape },
      { type: 'circle', cx: 980, cy: 670, r: 30, fill: C.coral },
      { type: 'circle', cx: 1100, cy: 380, r: 34, fill: C.sky, stroke: C.ink, strokeWidth: 4 },
      ...arrow(1210, 430, 1030, 560, C.ink, 8, 20),
      { type: 'rect', x: 160, y: 300, width: 260, height: 150, rx: 24, fill: C.card, stroke: C.ink, strokeWidth: 6 },
      { type: 'circle', cx: 220, cy: 375, r: 16, fill: C.coral },
      { type: 'circle', cx: 270, cy: 375, r: 16, fill: C.coral },
      { type: 'circle', cx: 320, cy: 375, r: 16, fill: C.coral },
      { type: 'circle', cx: 370, cy: 375, r: 16, fill: C.card, stroke: C.ink, strokeWidth: 3 },
    ],
  },

  'lesson/how-apps-work': {
    alt: 'A browser window with a big button and a click — your first screen.',
    viewBox: '0 0 1600 900',
    shapes: [
      heroBg(C.skySoft),
      { type: 'rect', x: 260, y: 130, width: 1080, height: 640, rx: 34, fill: C.card, stroke: C.ink, strokeWidth: 6 },
      { type: 'line', x1: 260, y1: 206, x2: 1340, y2: 206, stroke: C.ink, strokeWidth: 4, opacity: 0.35 },
      { type: 'circle', cx: 310, cy: 168, r: 9, fill: C.coral },
      { type: 'circle', cx: 340, cy: 168, r: 9, fill: C.sunshine },
      { type: 'circle', cx: 370, cy: 168, r: 9, fill: C.mint },
      { type: 'rect', x: 420, y: 150, width: 600, height: 36, rx: 18, fill: C.skySoft },
      { type: 'rect', x: 640, y: 380, width: 360, height: 130, rx: 28, fill: C.coral, stroke: C.ink, strokeWidth: 6 },
      { type: 'circle', cx: 950, cy: 500, r: 48, fill: 'none', stroke: C.sunshine, strokeWidth: 7 },
      { type: 'circle', cx: 950, cy: 500, r: 76, fill: 'none', stroke: C.sunshine, strokeWidth: 7, opacity: 0.6 },
      { type: 'polygon', points: '930,470 930,560 960,530 990,590 1010,580 980,520 1030,516', fill: C.card, stroke: C.ink, strokeWidth: 5 },
    ],
  },

  'lesson/game-loop-physics': {
    alt: 'A ball bounces inside a game frame while a loop arrow runs around it.',
    viewBox: '0 0 1600 900',
    shapes: [
      heroBg(C.coralSoft),
      { type: 'rect', x: 280, y: 120, width: 1040, height: 660, rx: 36, fill: C.card, stroke: C.ink, strokeWidth: 6 },
      { type: 'circle', cx: 700, cy: 310, r: 52, fill: C.sunshine, stroke: C.ink, strokeWidth: 6 },
      { type: 'path', d: 'M700 310 Q820 160 980 600', fill: 'none', stroke: C.coral, strokeWidth: 12, dash: '16 16' },
      { type: 'rect', x: 820, y: 680, width: 260, height: 32, rx: 16, fill: C.grape, stroke: C.ink, strokeWidth: 5 },
      { type: 'path', d: 'M1200 300 A80 80 0 1 1 1140 180', fill: 'none', stroke: C.mint, strokeWidth: 14 },
      { type: 'polygon', points: arrowHead(1140, 180, -0.2, -1, 28), fill: C.mint },
      { type: 'polygon', points: star(1300, 180, 20, 8, 4), fill: C.sunshine, opacity: 0.9 },
    ],
  },

  'lesson/logic-state-debugging': {
    alt: 'Three machines under a magnifier: two broken, one fixed with a check.',
    viewBox: '0 0 1600 900',
    shapes: [
      heroBg(C.sunshineSoft),
      ...gear(400, 500, 130, C.card, C.coral, 8),
      { type: 'path', d: 'M330 540 L400 500 L370 460 L430 440', fill: 'none', stroke: C.ink, strokeWidth: 6 },
      ...gear(800, 540, 120, C.card, C.coral, 8),
      { type: 'path', d: 'M750 590 L810 540 L770 510 L830 480', fill: 'none', stroke: C.ink, strokeWidth: 6 },
      ...gear(1200, 480, 135, C.card, C.mint, 8),
      checkMark(1160, 500, 80, C.mint, 14),
      ...magnifier(860, 330, 130, C.coral, 11),
      { type: 'polygon', points: star(1380, 220, 22, 9, 4), fill: C.sunshine, opacity: 0.9 },
    ],
  },

  'lesson/how-ai-learns': {
    alt: 'Many dots become a trend line, and a network of connections turns them into a prediction.',
    viewBox: '0 0 1600 900',
    shapes: [
      heroBg(C.grapeSoft),
      { type: 'circle', cx: 260, cy: 640, r: 16, fill: C.sky },
      { type: 'circle', cx: 380, cy: 540, r: 16, fill: C.mint },
      { type: 'circle', cx: 500, cy: 660, r: 16, fill: C.sunshine },
      { type: 'circle', cx: 620, cy: 500, r: 16, fill: C.coral },
      { type: 'circle', cx: 740, cy: 580, r: 16, fill: C.sky },
      { type: 'circle', cx: 860, cy: 430, r: 16, fill: C.mint },
      { type: 'path', d: 'M220 700 L900 300', fill: 'none', stroke: C.coral, strokeWidth: 12 },
      { type: 'circle', cx: 1180, cy: 470, r: 160, fill: C.card, stroke: C.grape, strokeWidth: 7 },
      { type: 'circle', cx: 1110, cy: 420, r: 12, fill: C.grape },
      { type: 'circle', cx: 1210, cy: 380, r: 12, fill: C.grape },
      { type: 'circle', cx: 1260, cy: 500, r: 12, fill: C.grape },
      { type: 'circle', cx: 1160, cy: 540, r: 12, fill: C.grape },
      { type: 'line', x1: 1110, y1: 420, x2: 1210, y2: 380, stroke: C.grape, strokeWidth: 4 },
      { type: 'line', x1: 1210, y1: 380, x2: 1260, y2: 500, stroke: C.grape, strokeWidth: 4 },
      { type: 'line', x1: 1260, y1: 500, x2: 1160, y2: 540, stroke: C.grape, strokeWidth: 4 },
      { type: 'line', x1: 1160, y1: 540, x2: 1110, y2: 420, stroke: C.grape, strokeWidth: 4 },
      { type: 'polygon', points: star(1400, 220, 22, 9, 4), fill: C.sunshine, opacity: 0.9 },
    ],
  },

  'lesson/prompt-engineering': {
    alt: 'A megaphone with sound waves and a precision dial — a prompt with guardrails.',
    viewBox: '0 0 1600 900',
    shapes: [
      heroBg(C.bubblegumSoft),
      { type: 'polygon', points: '360,360 720,240 720,600 360,480', fill: C.bubblegum, stroke: C.ink, strokeWidth: 7 },
      { type: 'rect', x: 300, y: 380, width: 80, height: 140, rx: 24, fill: C.card, stroke: C.ink, strokeWidth: 6 },
      { type: 'path', d: 'M780 300 Q850 420 780 540', fill: 'none', stroke: C.bubblegum, strokeWidth: 12 },
      { type: 'path', d: 'M850 250 Q950 420 850 590', fill: 'none', stroke: C.bubblegum, strokeWidth: 12, opacity: 0.7 },
      { type: 'circle', cx: 1180, cy: 450, r: 150, fill: C.card, stroke: C.ink, strokeWidth: 8 },
      ...rays(1180, 450, 120, 140, C.bubblegum, 12, 6),
      { type: 'line', x1: 1180, y1: 450, x2: 1250, y2: 350, stroke: C.coral, strokeWidth: 12 },
      { type: 'circle', cx: 1180, cy: 450, r: 18, fill: C.coral, stroke: C.ink, strokeWidth: 4 },
      { type: 'polygon', points: star(1400, 220, 22, 9, 4), fill: C.sunshine, opacity: 0.9 },
    ],
  },

  'lesson/first-agentic-build': {
    alt: 'A robot holds a plan/diff/test checklist and a tool — a first agentic build.',
    viewBox: '0 0 1600 900',
    shapes: [
      heroBg(C.mintSoft),
      { type: 'rect', x: 240, y: 380, width: 300, height: 240, rx: 46, fill: C.card, stroke: C.ink, strokeWidth: 6 },
      { type: 'rect', x: 300, y: 240, width: 180, height: 150, rx: 34, fill: C.card, stroke: C.ink, strokeWidth: 6 },
      { type: 'circle', cx: 350, cy: 306, r: 12, fill: C.ink },
      { type: 'circle', cx: 430, cy: 306, r: 12, fill: C.ink },
      { type: 'line', x1: 390, y1: 240, x2: 390, y2: 204, stroke: C.ink, strokeWidth: 5 },
      { type: 'circle', cx: 390, cy: 194, r: 12, fill: C.coral, stroke: C.ink, strokeWidth: 4 },
      { type: 'rect', x: 650, y: 220, width: 400, height: 460, rx: 30, fill: C.card, stroke: C.ink, strokeWidth: 6 },
      { type: 'rect', x: 770, y: 196, width: 160, height: 44, rx: 18, fill: C.sunshine, stroke: C.ink, strokeWidth: 5 },
      checkMark(700, 320, 48, C.mint, 9),
      checkMark(700, 440, 48, C.mint, 9),
      checkMark(700, 560, 48, C.mint, 9),
      ...gear(1220, 560, 90, C.coral, C.ink, 6),
      { type: 'polygon', points: star(1380, 220, 22, 9, 4), fill: C.sunshine, opacity: 0.9 },
    ],
  },

  /* ------------------------------------------------------------------ */
  /* Status badges (7)                                                   */
  /* ------------------------------------------------------------------ */
  'status/noob': {
    alt: 'Noob badge: a sprout with two leaves growing from the soil: everyone starts here.',
    viewBox: '0 0 256 256',
    shapes: [
      ...badgeBase(C.mint, C.mintSoft),
      { type: 'path', d: 'M70 192 Q128 170 186 192 Q128 220 70 192', fill: C.ink, opacity: 0.16 },
      { type: 'path', d: 'M128 190 C128 160 128 132 128 106', fill: 'none', stroke: C.mint, strokeWidth: 10 },
      { type: 'path', d: 'M128 146 C100 146 82 126 82 100 C110 100 128 120 128 146', fill: C.mint, stroke: C.mint, strokeWidth: 3 },
      { type: 'path', d: 'M128 126 C156 126 174 106 174 80 C146 80 128 100 128 126', fill: C.sunshine, stroke: C.sunshine, strokeWidth: 3 },
      { type: 'polygon', points: star(190, 74, 14, 6, 4), fill: C.sunshine },
      { type: 'polygon', points: star(66, 86, 10, 4, 4), fill: C.sunshine, opacity: 0.85 },
    ],
  },

  'status/tinkerer': {
    alt: 'Tinkerer badge: a small wind-up robot with a key in its back.',
    viewBox: '0 0 256 256',
    shapes: [
      ...badgeBase(C.sky, C.skySoft),
      { type: 'rect', x: 78, y: 140, width: 88, height: 58, rx: 18, fill: C.card, stroke: C.ink, strokeWidth: 5 },
      { type: 'rect', x: 92, y: 88, width: 60, height: 48, rx: 14, fill: C.card, stroke: C.ink, strokeWidth: 5 },
      { type: 'circle', cx: 110, cy: 112, r: 5, fill: C.ink },
      { type: 'circle', cx: 134, cy: 112, r: 5, fill: C.ink },
      { type: 'line', x1: 122, y1: 88, x2: 122, y2: 74, stroke: C.ink, strokeWidth: 4 },
      { type: 'circle', cx: 122, cy: 68, r: 6, fill: C.coral, stroke: C.ink, strokeWidth: 3 },
      { type: 'line', x1: 166, y1: 169, x2: 196, y2: 169, stroke: C.sky, strokeWidth: 8 },
      { type: 'circle', cx: 208, cy: 169, r: 14, fill: 'none', stroke: C.sky, strokeWidth: 7 },
      { type: 'line', x1: 208, y1: 155, x2: 208, y2: 145, stroke: C.sky, strokeWidth: 7 },
      { type: 'line', x1: 208, y1: 183, x2: 208, y2: 193, stroke: C.sky, strokeWidth: 7 },
    ],
  },

  'status/box-builder': {
    alt: 'Box Builder badge: three stacked boxes.',
    viewBox: '0 0 256 256',
    shapes: [
      ...badgeBase(C.grape, C.grapeSoft),
      { type: 'rect', x: 62, y: 160, width: 132, height: 46, rx: 12, fill: C.card, stroke: C.ink, strokeWidth: 5 },
      { type: 'rect', x: 78, y: 110, width: 100, height: 46, rx: 12, fill: C.grape, stroke: C.ink, strokeWidth: 5 },
      { type: 'rect', x: 94, y: 60, width: 68, height: 46, rx: 12, fill: C.card, stroke: C.ink, strokeWidth: 5 },
      { type: 'line', x1: 128, y1: 60, x2: 128, y2: 106, stroke: C.ink, strokeWidth: 3, opacity: 0.4 },
    ],
  },

  'status/rule-keeper': {
    alt: 'Rule Keeper badge: a shield with a check.',
    viewBox: '0 0 256 256',
    shapes: [
      ...badgeBase(C.sunshine, C.sunshineSoft),
      { type: 'path', d: 'M128 46 L196 74 V138 Q196 188 128 214 Q60 188 60 138 V74 Z', fill: C.card, stroke: C.sunshine, strokeWidth: 8 },
      checkMark(92, 132, 72, C.mint, 12),
    ],
  },

  'status/loop-tamer': {
    alt: 'Loop Tamer badge: a circular loop arrow around a small star.',
    viewBox: '0 0 256 256',
    shapes: [
      ...badgeBase(C.mint, C.mintSoft),
      { type: 'path', d: 'M76 142 A54 54 0 1 1 172 128', fill: 'none', stroke: C.mint, strokeWidth: 12 },
      { type: 'polygon', points: arrowHead(172, 128, 0.6, -1, 24), fill: C.mint },
      { type: 'polygon', points: star(128, 128, 26, 11, 5), fill: C.sunshine, stroke: C.ink, strokeWidth: 3 },
    ],
  },

  'status/bug-hunter': {
    alt: 'Bug Hunter badge: a ladybug under a magnifier.',
    viewBox: '0 0 256 256',
    shapes: [
      ...badgeBase(C.coral, C.coralSoft),
      { type: 'ellipse', cx: 108, cy: 150, rx: 36, ry: 44, fill: C.coral, stroke: C.ink, strokeWidth: 4 },
      { type: 'circle', cx: 108, cy: 100, r: 20, fill: C.coral, stroke: C.ink, strokeWidth: 4 },
      { type: 'line', x1: 108, y1: 106, x2: 108, y2: 194, stroke: C.ink, strokeWidth: 3 },
      { type: 'circle', cx: 90, cy: 140, r: 6, fill: C.ink },
      { type: 'circle', cx: 126, cy: 140, r: 6, fill: C.ink },
      { type: 'circle', cx: 90, cy: 170, r: 6, fill: C.ink },
      { type: 'circle', cx: 126, cy: 170, r: 6, fill: C.ink },
      ...magnifier(160, 140, 34, C.ink, 7),
    ],
  },

  'status/coding-wizard': {
    alt: 'Coding Wizard badge: a wizard hat with a star and sparkles.',
    viewBox: '0 0 256 256',
    shapes: [
      ...badgeBase(C.bubblegum, C.bubblegumSoft),
      { type: 'path', d: 'M70 174 L128 58 L186 174 Z', fill: C.bubblegum, stroke: C.ink, strokeWidth: 5 },
      { type: 'ellipse', cx: 128, cy: 176, rx: 74, ry: 18, fill: C.bubblegum, stroke: C.ink, strokeWidth: 5 },
      { type: 'polygon', points: star(128, 100, 22, 9, 5), fill: C.sunshine, stroke: C.ink, strokeWidth: 3 },
      { type: 'polygon', points: star(188, 70, 12, 5, 4), fill: C.sunshine },
      { type: 'polygon', points: star(66, 88, 10, 4, 4), fill: C.sunshine, opacity: 0.85 },
    ],
  },
};
