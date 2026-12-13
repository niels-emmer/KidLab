/**
 * Road to Coding art registry — P2a.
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
 * P2a ships only chapter 1: three lesson heroes, one chapter banner and the
 * Tinkerer badge. Every other key deliberately falls back to `RoadPoster`;
 * `npm --prefix apps/web run check:art` reports coverage and fails on a broken
 * key, a remote reference, a text shape or an off-palette colour.
 *
 * Style (docs/ROAD-ART.md): flat, 2-tone, 3 px rounded strokes by default, no
 * gradients over 12 %, no text inside the art, one strong silhouette.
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
  /** e.g. "0 0 1600 900"; heroes are 1600×900, banners 1200×400, badges 256×256. */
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

export const ROAD_ART: Record<string, RoadArtDefinition> = {
  'chapter/wake-up-robot': {
    alt: 'A friendly robot wakes up beside a rising sun.',
    viewBox: '0 0 1200 400',
    shapes: [
      { type: 'rect', x: 0, y: 0, width: 1200, height: 400, rx: 28, fill: C.skySoft },
      { type: 'path', d: 'M0 338 Q300 312 600 332 T1200 330', fill: 'none', stroke: C.sky, strokeWidth: 10, opacity: 0.55 },
      // Sun
      { type: 'circle', cx: 180, cy: 150, r: 58, fill: C.sunshine },
      ...rays(180, 150, 76, 102, C.sunshine, 8, 10),
      // Clouds
      { type: 'ellipse', cx: 430, cy: 108, rx: 58, ry: 26, fill: C.card, opacity: 0.85 },
      { type: 'ellipse', cx: 486, cy: 116, rx: 40, ry: 20, fill: C.card, opacity: 0.75 },
      { type: 'ellipse', cx: 1080, cy: 90, rx: 46, ry: 20, fill: C.card, opacity: 0.7 },
      // Robot body + head
      { type: 'rect', x: 760, y: 170, width: 240, height: 160, rx: 38, fill: C.card, stroke: C.ink, strokeWidth: 5 },
      { type: 'rect', x: 805, y: 85, width: 150, height: 108, rx: 30, fill: C.card, stroke: C.ink, strokeWidth: 5 },
      { type: 'line', x1: 880, y1: 85, x2: 880, y2: 55, stroke: C.ink, strokeWidth: 5 },
      { type: 'circle', cx: 880, cy: 45, r: 11, fill: C.coral, stroke: C.ink, strokeWidth: 4 },
      { type: 'circle', cx: 846, cy: 136, r: 10, fill: C.ink },
      { type: 'circle', cx: 914, cy: 136, r: 10, fill: C.ink },
      { type: 'path', d: 'M856 160 Q880 178 904 160', fill: 'none', stroke: C.ink, strokeWidth: 5 },
      // Power symbol on the chest
      { type: 'circle', cx: 880, cy: 242, r: 30, fill: C.mintSoft, stroke: C.ink, strokeWidth: 4 },
      { type: 'line', x1: 880, y1: 224, x2: 880, y2: 242, stroke: C.mint, strokeWidth: 7 },
      { type: 'path', d: 'M864 234 A20 20 0 1 0 896 234', fill: 'none', stroke: C.mint, strokeWidth: 7 },
      // Arms and feet
      { type: 'rect', x: 726, y: 198, width: 34, height: 92, rx: 17, fill: C.sky, stroke: C.ink, strokeWidth: 4 },
      { type: 'rect', x: 1000, y: 198, width: 34, height: 92, rx: 17, fill: C.sky, stroke: C.ink, strokeWidth: 4 },
      { type: 'rect', x: 806, y: 330, width: 46, height: 30, rx: 14, fill: C.coral, stroke: C.ink, strokeWidth: 4 },
      { type: 'rect', x: 908, y: 330, width: 46, height: 30, rx: 14, fill: C.coral, stroke: C.ink, strokeWidth: 4 },
      // Wake-up spark
      { type: 'polygon', points: star(1060, 150, 24, 10, 4), fill: C.sunshine },
      { type: 'polygon', points: star(1110, 208, 14, 6, 4), fill: C.sunshine, opacity: 0.8 },
    ],
  },

  'lesson/rules-around-you': {
    alt: 'A rule card shows a sun and an arrow to an open door, with a cat walking outside: when the sun is up, the cat goes out.',
    viewBox: '0 0 1600 900',
    shapes: [
      { type: 'rect', x: 0, y: 0, width: 1600, height: 900, rx: 44, fill: C.skySoft },
      { type: 'path', d: 'M0 762 Q400 730 800 750 T1600 748', fill: 'none', stroke: C.sky, strokeWidth: 10, opacity: 0.55 },
      // Rule card
      { type: 'rect', x: 330, y: 190, width: 920, height: 440, rx: 48, fill: C.card, stroke: C.ink, strokeWidth: 6 },
      // Sun = the WHEN
      { type: 'circle', cx: 560, cy: 390, r: 62, fill: C.sunshine },
      ...rays(560, 390, 80, 108, C.sunshine, 8, 9),
      // Arrow = THEN
      { type: 'line', x1: 680, y1: 430, x2: 900, y2: 430, stroke: C.coral, strokeWidth: 16 },
      { type: 'polygon', points: arrowHead(900, 430, 1, 0, 30), fill: C.coral },
      // Door = the action
      { type: 'rect', x: 990, y: 300, width: 160, height: 280, rx: 16, fill: C.skySoft, stroke: C.ink, strokeWidth: 6 },
      { type: 'circle', cx: 1122, cy: 445, r: 9, fill: C.ink },
      // Cat walking outside
      { type: 'ellipse', cx: 1268, cy: 640, rx: 86, ry: 52, fill: C.grape, stroke: C.ink, strokeWidth: 5 },
      { type: 'circle', cx: 1352, cy: 586, r: 46, fill: C.grape, stroke: C.ink, strokeWidth: 5 },
      { type: 'polygon', points: '1322,552 1330,508 1354,540', fill: C.grape, stroke: C.ink, strokeWidth: 4 },
      { type: 'polygon', points: '1360,540 1384,512 1386,556', fill: C.grape, stroke: C.ink, strokeWidth: 4 },
      { type: 'circle', cx: 1342, cy: 580, r: 5, fill: C.card },
      { type: 'circle', cx: 1368, cy: 580, r: 5, fill: C.card },
      { type: 'path', d: 'M1190 636 Q1140 610 1120 660', fill: 'none', stroke: C.grape, strokeWidth: 12 },
      { type: 'line', x1: 1230, y1: 682, x2: 1230, y2: 712, stroke: C.ink, strokeWidth: 8 },
      { type: 'line', x1: 1290, y1: 682, x2: 1290, y2: 712, stroke: C.ink, strokeWidth: 8 },
      // Mouse watching
      { type: 'ellipse', cx: 220, cy: 706, rx: 44, ry: 30, fill: C.coral, stroke: C.ink, strokeWidth: 4 },
      { type: 'circle', cx: 258, cy: 690, r: 22, fill: C.coral, stroke: C.ink, strokeWidth: 4 },
      { type: 'circle', cx: 248, cy: 674, r: 10, fill: C.coral, stroke: C.ink, strokeWidth: 3 },
      { type: 'circle', cx: 262, cy: 684, r: 3, fill: C.ink },
      { type: 'path', d: 'M176 706 Q144 690 150 664', fill: 'none', stroke: C.coral, strokeWidth: 6 },
      // Clouds
      { type: 'ellipse', cx: 300, cy: 120, rx: 64, ry: 26, fill: C.card, opacity: 0.85 },
      { type: 'ellipse', cx: 360, cy: 128, rx: 44, ry: 20, fill: C.card, opacity: 0.75 },
      { type: 'polygon', points: star(1460, 160, 22, 9, 4), fill: C.sunshine, opacity: 0.9 },
    ],
  },

  'lesson/turtle-first-steps': {
    alt: 'A turtle on a grid follows forward and turn commands along a dashed path to a star.',
    viewBox: '0 0 1600 900',
    shapes: [
      { type: 'rect', x: 0, y: 0, width: 1600, height: 900, rx: 44, fill: C.mintSoft },
      ...grid(1600, 900, 100, C.ink),
      // Command chips
      { type: 'rect', x: 140, y: 250, width: 190, height: 92, rx: 22, fill: C.card, stroke: C.ink, strokeWidth: 5 },
      { type: 'line', x1: 180, y1: 296, x2: 282, y2: 296, stroke: C.coral, strokeWidth: 12 },
      { type: 'polygon', points: arrowHead(292, 296, 1, 0, 22), fill: C.coral },
      { type: 'rect', x: 140, y: 390, width: 190, height: 92, rx: 22, fill: C.card, stroke: C.ink, strokeWidth: 5 },
      { type: 'path', d: 'M190 448 Q190 416 224 416 Q258 416 258 446', fill: 'none', stroke: C.grape, strokeWidth: 12 },
      { type: 'polygon', points: arrowHead(258, 446, 0, 1, 22), fill: C.grape },
      // Turtle
      { type: 'ellipse', cx: 360, cy: 654, rx: 96, ry: 66, fill: C.mint, stroke: C.ink, strokeWidth: 6 },
      { type: 'circle', cx: 360, cy: 648, r: 54, fill: C.mintSoft, stroke: C.ink, strokeWidth: 5 },
      { type: 'circle', cx: 458, cy: 618, r: 36, fill: C.mint, stroke: C.ink, strokeWidth: 5 },
      { type: 'circle', cx: 472, cy: 607, r: 6, fill: C.ink },
      { type: 'circle', cx: 304, cy: 704, r: 16, fill: C.mint, stroke: C.ink, strokeWidth: 4 },
      { type: 'circle', cx: 416, cy: 704, r: 16, fill: C.mint, stroke: C.ink, strokeWidth: 4 },
      { type: 'circle', cx: 312, cy: 602, r: 16, fill: C.mint, stroke: C.ink, strokeWidth: 4 },
      { type: 'circle', cx: 408, cy: 596, r: 16, fill: C.mint, stroke: C.ink, strokeWidth: 4 },
      { type: 'polygon', points: '266,654 232,642 264,676', fill: C.mint, stroke: C.ink, strokeWidth: 4 },
      // Dashed route and arrowheads
      { type: 'polyline', points: '480,620 720,400 1080,400 1180,270', fill: 'none', stroke: C.coral, strokeWidth: 10, dash: '14 16' },
      { type: 'polygon', points: arrowHead(720, 400, 0, -1, 26), fill: C.coral },
      { type: 'polygon', points: arrowHead(1080, 400, 1, 0, 26), fill: C.coral },
      { type: 'polygon', points: arrowHead(1180, 270, 1, -1, 26), fill: C.coral },
      // Goal star
      { type: 'polygon', points: star(1240, 230, 64, 28, 5), fill: C.sunshine, stroke: C.ink, strokeWidth: 5 },
      { type: 'polygon', points: star(1420, 160, 18, 8, 4), fill: C.sunshine, opacity: 0.85 },
    ],
  },

  'lesson/turtle-repeat': {
    alt: 'A turtle walks the same square path again and again, while a repeat loop circles in the middle.',
    viewBox: '0 0 1600 900',
    shapes: [
      { type: 'rect', x: 0, y: 0, width: 1600, height: 900, rx: 44, fill: C.grapeSoft },
      // The square the turtle draws
      { type: 'path', d: 'M520 690 L520 320 Q520 280 560 280 L1080 280 Q1120 280 1120 320 L1120 690 Q1120 730 1080 730 L560 730 Q520 730 520 690', fill: 'none', stroke: C.coral, strokeWidth: 16 },
      { type: 'polygon', points: arrowHead(520, 430, 0, -1, 26), fill: C.coral },
      { type: 'polygon', points: arrowHead(820, 280, 1, 0, 26), fill: C.coral },
      { type: 'polygon', points: arrowHead(1120, 560, 0, 1, 26), fill: C.coral },
      { type: 'polygon', points: arrowHead(820, 730, -1, 0, 26), fill: C.coral },
      // Repeat loop
      { type: 'path', d: 'M900 430 A120 120 0 1 1 840 610', fill: 'none', stroke: C.mint, strokeWidth: 14 },
      { type: 'polygon', points: arrowHead(840, 610, 0.4, 0.9, 30), fill: C.mint },
      // Footprints along the square
      { type: 'circle', cx: 520, cy: 600, r: 11, fill: C.mint, opacity: 0.85 },
      { type: 'circle', cx: 520, cy: 480, r: 11, fill: C.mint, opacity: 0.85 },
      { type: 'circle', cx: 660, cy: 280, r: 11, fill: C.mint, opacity: 0.85 },
      { type: 'circle', cx: 980, cy: 280, r: 11, fill: C.mint, opacity: 0.85 },
      { type: 'circle', cx: 1120, cy: 430, r: 11, fill: C.mint, opacity: 0.85 },
      { type: 'circle', cx: 1120, cy: 620, r: 11, fill: C.mint, opacity: 0.85 },
      { type: 'circle', cx: 960, cy: 730, r: 11, fill: C.mint, opacity: 0.85 },
      { type: 'circle', cx: 660, cy: 730, r: 11, fill: C.mint, opacity: 0.85 },
      // The turtle at the start
      { type: 'ellipse', cx: 410, cy: 720, rx: 78, ry: 52, fill: C.mint, stroke: C.ink, strokeWidth: 5 },
      { type: 'circle', cx: 410, cy: 716, r: 42, fill: C.mintSoft, stroke: C.ink, strokeWidth: 4 },
      { type: 'circle', cx: 490, cy: 692, r: 28, fill: C.mint, stroke: C.ink, strokeWidth: 4 },
      { type: 'circle', cx: 502, cy: 684, r: 5, fill: C.ink },
      { type: 'circle', cx: 360, cy: 760, r: 12, fill: C.mint, stroke: C.ink, strokeWidth: 3 },
      { type: 'circle', cx: 452, cy: 760, r: 12, fill: C.mint, stroke: C.ink, strokeWidth: 3 },
      { type: 'polygon', points: star(1380, 200, 22, 9, 4), fill: C.sunshine, opacity: 0.9 },
    ],
  },

  'status/tinkerer': {
    alt: 'Tinkerer badge: a green sprout with two leaves growing from the soil.',
    viewBox: '0 0 256 256',
    shapes: [
      { type: 'circle', cx: 128, cy: 128, r: 120, fill: C.mintSoft, stroke: C.mint, strokeWidth: 8 },
      { type: 'circle', cx: 128, cy: 128, r: 98, fill: 'none', stroke: C.card, strokeWidth: 4, opacity: 0.8 },
      // Soil
      { type: 'path', d: 'M70 192 Q128 170 186 192 Q128 220 70 192', fill: C.ink, opacity: 0.16 },
      // Stem and leaves
      { type: 'path', d: 'M128 190 C128 160 128 132 128 106', fill: 'none', stroke: C.mint, strokeWidth: 10 },
      { type: 'path', d: 'M128 146 C100 146 82 126 82 100 C110 100 128 120 128 146', fill: C.mint, stroke: C.mint, strokeWidth: 3 },
      { type: 'path', d: 'M128 126 C156 126 174 106 174 80 C146 80 128 100 128 126', fill: C.sunshine, stroke: C.sunshine, strokeWidth: 3 },
      { type: 'polygon', points: star(190, 74, 14, 6, 4), fill: C.sunshine },
      { type: 'polygon', points: star(66, 86, 10, 4, 4), fill: C.sunshine, opacity: 0.85 },
    ],
  },
};

/** Keys P2a deliberately ships; everything else falls back to RoadPoster. */
export const ROAD_ART_P2A_KEYS = [
  'chapter/wake-up-robot',
  'lesson/rules-around-you',
  'lesson/turtle-first-steps',
  'lesson/turtle-repeat',
  'status/tinkerer',
] as const;
