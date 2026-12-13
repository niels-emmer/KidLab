# Gamification — points, status, weeks, badges, trophies

KidLab has a family trophy board. It is deliberately small: points for things a
learner already did, one weekly champion, a story timeline, a badge shelf, and a
**status** derived from completed chapters. There is no paid currency, no shop,
no loss condition, and no notification.

Two rules decide the whole design:

1. **Only the server awards points.** A request never carries a point amount; the
   server maps an action to a fixed table (`apps/api/src/lib/gamification.ts`).
2. **Points never go down.** Nothing decays, expires, or is subtracted. A missed
   week is a week with fewer points, never a punishment.

Status is a third rule: **status comes from completed chapters, never points.**
Two kids can have the same score and different statuses.

## Scoring

| Action | Kind / slug | Points | Cap / repeat |
| --- | --- | --- | --- |
| Master a path lesson (understood **and** all gates passed) | `lesson_mastered:<lesson>` | **60** | once per lesson |
| Pass an exercise / any challenge | `challenge:<challenge>` | 30 | once per challenge |
| Complete a chapter (all its lessons mastered) | `chapter:<chapter>` | **100** | once per chapter |
| Complete the whole road | `road:v2` | **250** | once |
| Create a project | `project:<projectId>` | 10 | **1 per profile per UTC day** |
| Save a real file change | `version:<projectId>:<epoch-ms>` | 5 | 2 per profile per UTC day |
| Pass an agentic test | `agent_test:<YYYY-MM-DD>` | 15 | **1 per profile per UTC day** |
| Active day (any other event that day) | `streak:<YYYY-MM-DD>` | 5 | 1/day, at most 35 per ISO week |
| Win a closed week | `weekly_champions` | 50 | once per week, career only |
| Re-read / replay / repeat | — | **0** | explicit |

The legacy `lesson` kind (20 points) remains in the table **for backfill and
history only**. A new lesson-gate press no longer pays 20; the 60-point
`lesson_mastered` event lands only when the exercises also pass. Existing 1.6
events are untouched. Any "lessons finished" count must include **both** kinds:
the Grown-ups Stats aggregation (`lib/stats.ts`) and the timeline both count
`lesson` + `lesson_mastered`, so old history and new mastery stay one number.

Path economy: 19 × 60 + 26 × 30 + 6 × 100 + 250 = **2 770** career points. Every
non-path, non-repeatable point available in the app is 240; repeats pay 0. The
path is ~92% of earnable points and 100% of status.

## Where awards are wired in

| Event | Mutation point |
| --- | --- |
| `lesson_mastered`, `chapter`, `road` | `lib/road.ts` `ensureLessonMastery()` — called from `POST /api/progress` and every successful `POST /api/challenges/:slug/check`; it awards only on a real transition and is idempotent |
| `challenge` | `lib/progress.ts` `recordProgress()` (a first challenge insert only) |
| `project` | `POST /api/projects` — `awardProject()` caps at 1/profile/UTC day |
| `version` | `PUT /api/projects/:id` when files really changed; manual snapshot when it differs |
| `agent_test` | `POST /api/agent` with `stage:"test"` and `passed:true` — `awardAgentTest()` keys the slug by day |
| `streak` | awarded automatically after any other event on a new UTC day |

Order does not matter: "understood" and "the gates passed" can arrive in either
order. The mastery helper evaluates both proofs. Re-pressing the understand CTA
or re-playing a challenge writes no new event (unique `(profile, kind, slug)`).

## Dedupe and caps

Uniqueness is one index on `activity_events(profile_id, kind, slug)` plus the
slug convention:

| Kind | Slug | Repeatable? |
| --- | --- | --- |
| `lesson` (history) / `lesson_mastered` | the lesson slug | no |
| `challenge` | the challenge slug | no |
| `chapter` | the chapter slug | no |
| `road` | `v2` | no |
| `project` | the project id | no, plus 1/profile/day |
| `version` | `<projectId>:<epoch-ms>` | yes, capped 2/day |
| `agent_test` | `<YYYY-MM-DD>` | yes, 1/profile/day regardless of project |
| `streak` | `<YYYY-MM-DD>` | yes, 1/day, 35/week |

Every insert uses `ON CONFLICT DO NOTHING`. A double-submitted request, a retried
save, or two tabs cannot pay twice. A project pays only for the first creation of
the UTC day; blank-project spam after it pays 0.

## Status (derived from chapters, never points)

The ladder is `noob → tinkerer → box-builder → rule-keeper → loop-tamer →
bug-hunter → coding-wizard` (proposal §5). `lib/roadStatus.ts`
`deriveRoadStatus(profileId)` is the single derivation: a chapter is complete
when every lesson in it is understood and every required gate passed; the status
is the highest completed chapter's `statusId`, and `noob` otherwise.

Chapter membership is one rule everywhere: `chapterLessonSlugs()` (authored
order, filtered to lessons that still exist) is shared by the road, status and
certificate issuance. Deleting a lesson shrinks the chapter consistently; an
empty chapter is never complete (INV-30).

It is surfaced on the trophy board (a status chip per player plus the child's own
status card), the Home greeting ("Hi Sam — Tinkerer"), and the Grown-ups kids
list. It is **not** shown on the lesson CTA, which always names the next action.
Scoreboard sorting and point totals are unchanged; the status fields are
additive. Preview/demo profiles keep their existing privacy rules.

The one-time "you're already a <status>" summary is **grandfathered-only**: it
appears only when the latest completed chapter's evidence predates the cutover. A status earned after the cutover is never labelled "already" and never shows it.

## No retro-pay and the grandfather migration

The cutover migration changes `activity_events.kind` (a SQLite CHECK), so `db/migrations.ts`
rebuilds the table **once** behind `settings.schema_activity_kinds_v2`, copying
every row and recreating all three indexes. It includes every kind we expect to
need, so it never runs again.

**A 1.6 profile that was already a Tinkerer at upgrade gets zero new path
events.** The cutover is an explicit setting, `road_awards_cutover_v1`, written
at the first boot after the cutover migration. `ensureLessonMastery` compares the lesson's latest
evidence timestamp (the understand row or its last gate pass) with that marker:

- evidence **before** the marker → grandfathered, no `lesson_mastered` /
  `chapter` / `road` event;
- evidence **after** the marker → the lesson completed after the cutover and pays
  normally;
- a chapter/road that was already complete before the cutover never pays, even
  when a later read evaluates it again.

Existing events, career totals, weekly/monthly windows and the `weekly_champions`
rows are not rewritten. The one-time "you're already a <status>" card is driven
by a **server-side** `profiles.road_summary_seen` marker (dismissed through
`POST /api/road/summary-seen`), so a second device does not see it again; a fresh
`noob` profile never sees it.

## Time: ISO weeks, UTC days

- A week is an **ISO week in UTC**: Monday 00:00 UTC to the next Monday 00:00 UTC.
- An active day is a **UTC calendar day**, so a streak day and a week always use
  the same clock (`2026-12-07` is Monday for everyone).
- `weekStart` values are stored as `YYYY-MM-DD` (the Monday), which sorts and
  compares as text.
- `month` windows are the current UTC calendar month. `all` runs from the epoch.

The local-time `dayKey()` in `lib/store.ts` is still used for the daily AI cap.
Gamification does not reuse it; mixing local and UTC days is how "yesterday's
points moved today" bugs happen.

## Weekly champion

- A week is **closed** once its Monday is before the current week's Monday.
- `sweepChampions()` runs at boot and lazily before a scoreboard read. It groups
  that week's events per profile and picks the winner by points, then earliest
  last event, then name.
- The winner gets one `weekly_champions` row (primary key `week_start`), the
  `champion` badge, the crown on the board, and +50 career points.
- Ties share ranks on the live board (1, 2, 2, 4); the stored champion is one
  deterministic winner.

## Badges

Badges are derived from events, never stored per profile.

| id | Label | Earned when |
| --- | --- | --- |
| `first-lesson` | First Lesson | first `lesson` or `lesson_mastered` event |
| `first-challenge` | Puzzle Passer | first challenge event |
| `first-project` | Maker | first project event |
| `first-test` | Test Pilot | first passed agent test |
| `streak-3` | Three in a Row | a run of 3 consecutive active days |
| `streak-7` | Week Streak | a run of 7 consecutive active days |
| `century` | 100 Points | career (events + champion bonuses) reaches 100 |
| `champion` | Weekly Champion | winning a closed week |

`nextBadge` is the first unearned badge in that order, with `progress` and
`target` for a friendly hint.

## API shapes

- `GET /api/scoreboard?window=week|month|all` — each player row (and `me`) now
  carries `status: { id, name, meaning }`; sorting, points and privacy are
  unchanged.
- `GET /api/road` — adds `showStatusSummary` (server marker + non-noob status).
- `POST /api/road/summary-seen` — idempotent dismissal.
- `GET /api/profiles` — each admin profile carries the derived `status`.
- `GET /api/scoreboard/timeline` — includes the new kinds with titles/points.

## Anti-dark-pattern rules

- **No loss aversion.** Points never decrease. The streak is a count of active
  days, never "don't lose your streak" and never a deadline.
- **No streak guilt.** A zero-day streak is shown as `0 days`, not a warning.
- **No notifications** about points, streaks or a missed day.
- **No comparison pressure.** The board is opt-out, family-only, and never shown
  to a parent account. Turning it off leaves a kid's own score visible.
- **No purchases, ads, or upsells.** Points cannot be bought, spent, or traded.
- **No infinite scroll.** The timeline is bounded with an explicit "show more".
- **Reduced motion respected.** Confetti is informational only.

## Operations

- Tables are additive (`CREATE TABLE IF NOT EXISTS` in `db/ddl.ts`); the
  `activity_events` kind change is a one-time rebuild in `db/migrations.ts`.
- `backfillActivity()` runs once behind `settings.activity_backfill_v1`: existing
  1.6 `progress` rows become old lesson/challenge events with their original
  timestamps, and old projects become project events. Every award is idempotent.
- A week that closed before the upgrade can still produce its champion; existing
  `weekly_champions` rows are never rewritten.
- `sweepChampions()` and the cutover marker are safe to re-run; both use
  sentinels/primary keys.
