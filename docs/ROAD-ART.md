# Road art style guide — "Paper Path"

The Road to Coding art is **inline SVG data**, not images. One registry
(`apps/web/src/assets/road/art.ts`) holds every asset; one renderer
(`apps/web/src/components/RoadArt.tsx`) draws it. Nothing is fetched, no font is
loaded, and a missing key falls back to the local `RoadPoster`.

## Style

- **Flat, 2-tone, rounded.** A soft accent fill plus one strong accent, on the
  card surface. No photorealism, no texture, no drop shadows inside the art.
- **Strokes:** 3 px default, `strokeLinecap="round"`, `strokeLinejoin="round"`.
  Focal details may use 4–6 px; direction arrows up to 16 px. Never a square cap.
- **Palette:** only the app tokens:
  `hsl(var(--accent-{sky,mint,grape,sunshine,coral,bubblegum}))`, their `-soft`
  variants, `hsl(var(--card))`, `hsl(var(--card-foreground))` and
  `hsl(var(--border))`. No raw hex, no rgb() literals, no external colour.
- **No text inside art.** The image stays language-neutral; the label lives in
  the `alt` text and the surrounding UI.
- **No gradients over 12 %**, no filters, no `<image>`, no `<foreignObject>`, no
  embedded raster, no `@import`, no remote URL of any kind.
- **Silhouette:** one strong idea per asset, roughly 3–6 shapes for the symbol
  (plus background and accents). It must read at 96 px and at 640 px wide.

## Canvas sizes

| Kind | viewBox | Notes |
|---|---|---|
| Lesson hero | `0 0 1600 900` | 16:9; the rendered hero is `aspect-video` |
| Chapter banner | `0 0 1200 400` | 3:1; header strip |
| Status badge | `0 0 256 256` | 1:1; circular, one symbol |

## Key convention

```
lesson/<slug>     e.g. lesson/turtle-repeat
chapter/<slug>    e.g. chapter/wake-up-robot
status/<id>       e.g. status/tinkerer
```

The API (`apps/api/src/data/road.ts`) declares the same keys on
`LESSON_ROAD[slug].heroArt`, `ROAD_CHAPTERS[].art`, and the status id.
`npm --prefix apps/web run check:art` reads both sides.

## Accessibility

- Meaningful art: `role="img"` + a meaningful `aria-label` from `alt`.
- Decorative art (a second copy beside a heading, a background flourish):
  `aria-hidden`, no role, no label. Use `decorative` on `<RoadArt>`.
- Never bake words into the SVG. A child who cannot read the UI still gets the
  concept from the shapes; a screen reader gets the sentence from `alt`.

## Fallback

Any key without an entry renders `RoadPoster` (accent tile + Lucide concept icon
+ lesson/chapter number). It is a real, pleasant poster — never a grey box,
never alt-text-only. P2b completes the set: every chapter, lesson and status key
has real art, and `check:art` fails if one is missing. The poster remains the
deliberate-missing-key fallback.

## The approved chapter-1 sample (corrected)

| Key | What it shows |
|---|---|
| `chapter/wake-up-robot` | A friendly robot waking beside a rising sun. |
| `lesson/rules-around-you` | A rule card (sun → arrow → open door) with a cat walking out. |
| `lesson/turtle-first-steps` | A turtle on a grid following forward/turn commands to a star. |
| `lesson/turtle-repeat` | The same square path drawn again and again, with a repeat loop. |
| `status/noob` | The Noob badge: a sprout with two leaves — everyone starts here. |
| `status/tinkerer` | The Tinkerer badge: a small wind-up robot with a key in its back. |

P2b added the other 18 lesson heroes, 5 chapter banners and 6 status badges to
the same guide. The P2b report's contact sheet shows the complete 32-key set.

## Adding an asset

1. Add the key, `alt`, `viewBox` and shapes to `art.ts` (shapes are data; no JSX).
2. Keep the palette/stroke/text rules above.
3. Run `npm --prefix apps/api run check:road` (keys still match the map) and
   `npm --prefix apps/web run check:art` (key, alt, palette, no remote refs).
4. Look at it at 96 px and 640 px in both themes before merging.
