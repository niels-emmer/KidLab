# Gamification — points, weeks, badges, trophies

KidLab has a family trophy board. It is deliberately small: points for things a
learner already did, one weekly champion, a story timeline, and a badge shelf.
There is no paid currency, no shop, no loss condition, and no notification.

Two rules decide the whole design:

1. **Only the server awards points.** A request never carries a point amount; the
   server maps an action to a fixed table (`apps/api/src/lib/gamification.ts`).
2. **Points never go down.** Nothing decays, expires, or is subtracted. A missed
   week is simply a week with fewer points, never a punishment.

## Scoring

| Action | Points | Cap / dedupe |
| --- | --- | --- |
| Finish a lesson | 20 | once per profile per lesson slug |
| Pass a challenge | 30 | once per profile per challenge slug |
| Create a project | 10 | once per project |
| Save a real file change | 5 | at most 2 per profile per UTC day |
| Pass an agentic test | 15 | once per profile per project per UTC day |
| Active day (earned any event that day) | 5 | once per UTC day, at most 35 per ISO week |
| Win a closed week | 50 | once per week, career only |

`weekly_champions.points` stores the winner's **event** total for that week. The
50-point champion bonus is added to the career total separately, so detecting a
winner never rewrites a closed week's history and never seeds the next week's
score.

### Where awards are wired in

| Event | Mutation point |
| --- | --- |
| `lesson`, `challenge` | `lib/progress.ts` `recordProgress()` — used by `POST /api/progress`, `POST /api/challenges/:slug/check`, and the one-time import |
| `project` | `POST /api/projects` |
| `version` | `PUT /api/projects/:id` when the files really changed; `POST /api/projects/:id/versions` when the snapshot differs from the newest one |
| `agent_test` | `POST /api/agent` with `stage:"test"` **and** `passed:true` |
| `streak` | awarded automatically after any other event on a new UTC day |

The agent test award uses an optional `projectId` in the request (the Studio
passes it). Without one it is keyed to `none` for the day, so it still cannot be
farmed more than once a day.

## Road status (2.0 P1: state only, no new values)

The Road to Coding adds **derived status**, not points:

- A lesson is **mastered** when the child pressed *I understand*
  (`progress(kind='lesson')`) **and** every one of its `requiredChallengeSlugs`
  passed (`progress(kind='challenge')`). That state is computed on every
  `GET /api/road`; it is not an `activity_events` row.
- **Status** (`noob` → … → `coding-wizard`) is the highest completed chapter's
  status id. It is derived from completed chapters and is never bought with
  points.
- Existing awards are unchanged: mastering a lesson does **not** add a new point
  value in P1, and there is no `lesson_mastered` / `chapter` / `road` kind yet.
  Those land in **P4**, hung off the same `ensureLessonMastery()` helper, with the
  one-time `activity_events` CHECK rebuild and the project/agent-test caps.
- Grandfathering: existing `lesson` and `challenge` events are untouched, career
  and weekly totals keep working, and no retroactive points are paid for chapters
  a 1.6 child already completed.

## Time: ISO weeks, UTC days

- A week is an **ISO week in UTC**: Monday 00:00 UTC to the next Monday 00:00 UTC.
- An active day is a **UTC calendar day**, so a streak day and a week always use
  the same clock (`2026-12-07` is Monday for everyone).
- `weekStart` values are stored as `YYYY-MM-DD` (the Monday), which sorts and
  compares as text.
- `month` windows are the current UTC calendar month. `all` runs from the epoch.

The existing local-time `dayKey()` in `lib/store.ts` is still used for the daily
AI cap. Gamification does not reuse it; mixing local and UTC days is how
"yesterday's points moved today" bugs happen.

## Dedupe and caps

Uniqueness is enforced by a single index on `activity_events(profile_id, kind, slug)`
plus a slug convention per kind:

| Kind | Slug | Repeatable? |
| --- | --- | --- |
| `lesson` / `challenge` | the lesson/challenge slug | no |
| `project` | the project id | no |
| `version` | `<projectId>:<epoch-ms>` | yes, capped in code at 2/day/profile |
| `agent_test` | `<projectId or none>:<YYYY-MM-DD>` | yes, one per project per day |
| `streak` | `<YYYY-MM-DD>` | yes, one per day |

Every insert also uses `ON CONFLICT DO NOTHING`, so a double-submitted request, a
retried save, or two tabs cannot pay twice. A "version" award only happens when
the saved content actually differs (the PUT route compares `JSON.stringify`
before and after; the manual snapshot route compares against the newest version).

## Weekly champion

- A week is **closed** once its Monday is before the current week's Monday.
- `sweepChampions()` runs at boot and lazily before a scoreboard read. It groups
  that week's events per profile and picks the winner by points, then earliest
  last event, then name.
- The winner gets one `weekly_champions` row (primary key `week_start`), the
  `champion` badge, the crown on the board, and +50 career points.
- Ties share the win? No — `weekly_champions` has exactly one row per week, so
  the deterministic tie-break above chooses one champion. The **leaderboard**
  still shows shared ranks (1, 2, 2, 4) within a live window.

## Badges

Badges are derived, never stored per profile, so they cannot drift from the
events that earned them.

| id | Label | Earned when |
| --- | --- | --- |
| `first-lesson` | First Lesson | first lesson event |
| `first-challenge` | Puzzle Passer | first challenge event |
| `first-project` | Maker | first project event |
| `first-test` | Test Pilot | first passed agent test |
| `streak-3` | Three in a Row | a run of 3 consecutive active days |
| `streak-7` | Week Streak | a run of 7 consecutive active days |
| `century` | 100 Points | career (events + champion bonuses) reaches 100 |
| `champion` | Weekly Champion | winning a closed week |

`nextBadge` is the first unearned badge in that order, with `progress` and
`target` for a friendly hint ("Next: 82 of 100").

## API

Exact shapes are in `apps/api/src/routes/scoreboard.ts` and mirrored by
`apps/web/src/lib/api.ts`.

```
GET /api/scoreboard?window=week|month|all
GET /api/scoreboard/timeline?window=week|month|all
GET /api/scoreboard/badges
```

- All three require a session **with a learner profile**. A parent account (which
  has no profile) gets `403 {"error":{"code":"profile_required"}}`.
- Preview (`is_preview`) profiles are excluded from every board, champion sweep and
  family stat (`buildScoreboard`, `sweepChampions`, `buildFamilyStats`).
- `leaderboardEnabled` comes from the parent setting of the same name (default
  `true`). When `false`, `players` contains only the requesting learner, while
  `me`, the timeline, and badges are unchanged.
- Ordering: points descending, then earliest last event, then name. Ranks share
  ties (competition ranking: 1, 2, 2, 4).
- `champion` is always the latest closed week's winner, regardless of `window`.

## Privacy

The board exposes only `name`, `avatar`, `tier`, points, rank, and streak days —
all local family data. It never exposes usernames, emails, account ids, project
contents, mentor logs, or AI usage. There is no cross-install or cross-family
surface: the leaderboard is the profiles in this one SQLite file.

Names and avatars are chosen by the family; the app adds no real-name, photo, or
location field. A parent can turn the board off in **Grown-ups → Settings**.

## Anti-dark-pattern rules

- **No loss aversion.** Points never decrease. The streak is a count of active
  days, never "don't lose your streak" and never a deadline.
- **No streak guilt.** A zero-day streak is shown as `0 days`, not a warning, and
  no banner says a streak is about to end.
- **No notifications.** There are no push, email, or toast reminders about points.
- **No comparison pressure.** The board is opt-out, family-only, and never shown
  to a parent account. Turning it off leaves a kid's own score visible.
- **No purchases, ads, or upsells.** Points cannot be bought, spent, or traded.
- **No infinite scroll.** The timeline shows a bounded number of days with an
  explicit "show more" button.
- **Reduced motion respected.** The one-shot confetti is disabled by the global
  `prefers-reduced-motion` rule and is informational only.

## Operations

- Tables are additive (`CREATE TABLE IF NOT EXISTS` in `db/ddl.ts`). A legacy
  database gains them on the next boot; no data is rewritten.
- `backfillActivity()` runs once, guarded by `settings.activity_backfill_v1`:
  existing `progress` rows become lesson/challenge events with their original
  `created_at`, and existing `projects` become project events with their
  `created_at`. Every award is individually idempotent, so a crash between the
  inserts and the sentinel re-runs safely.
- Because the backfill keeps original timestamps, a week that closed before the
  upgrade can still produce its champion after the upgrade.
- `sweepChampions()` is also safe to run repeatedly: `weekly_champions.week_start`
  is the primary key and inserts use `ON CONFLICT DO NOTHING`.
