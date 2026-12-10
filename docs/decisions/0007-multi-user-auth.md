# ADR 0007 — Real multi-user accounts, invites, and email

- **Status:** Accepted
- **Date:** 2026-12-10
- **Supersedes:** the parent-PIN-only model (INV-2) and the PIN-based first-run
  wizard added in `25272b0`.

## Context

KidLab was a single-household app: "login" was a `localStorage` profile id, every
profile/project/mentor route was open, and the only secret was a parent PIN. The
operator wants to self-host it and invite other families. That requires real
identity: a logon screen for every user including the parent, passwords with a
kid-level strength lesson, invite-only signup with codes or email, and
email-based password reset.

The existing first-run wizard and `setup_complete` sentinel (commit `25272b0`)
are reusable scaffolding, but PINs are replaced by passwords. Existing installs
must upgrade without data loss.

## Decisions

1. **Accounts are real identity; profiles are learner state.**
   - New `accounts` table: `id`, `username` (unique, case-insensitive), `email`
     (optional, unique when present), `password_hash`, `password_salt`,
     `role` (`kid`|`parent`), timestamps.
   - `profiles.account_id` links a kid profile 1:1 to a kid account. A parent
     account has no profile. As of a login token, a kid can only reach its own
     profile; a parent can reach all.
   - Login identifier is **username**. Email is optional and used only for
     invite delivery and self-service reset.

2. **Sessions are httpOnly cookies, server-side, rolling 30-day expiry.**
   - Cookie `kidlab_session` holds a 32-byte random token; only its SHA-256 hash
     is stored in `sessions`. `HttpOnly`, `SameSite=Lax`, `Path=/`, and `Secure`
     when the request is HTTPS (`APP_URL` starts with `https://` or
     `COOKIE_SECURE=true`).
   - Logout deletes the row and clears the cookie. Password reset invalidates
     every session for that account; an in-session password change keeps the
     current session and kills the rest.

3. **Passwords use scrypt + a kid-friendly policy.**
   - Minimum 8 characters (max 200), not in a bundled common-password list, must
     not contain the username or email local part, must not equal the display
     name, and must not be a trivial repeat/sequence. No forced symbol or case
     classes, so passphrases work.
   - Rejection shows an interactive, kid-level lesson (`PasswordLesson`) with
     live per-rule feedback; the account is only created once it passes.
   - Reuse the scrypt + `timingSafeEqual` approach from `lib/pin.ts`.

4. **Invites are single-use, expiring, hashed codes.**
   - Parent creates an invite with display name, avatar, tier, and optional
     email. The returned code is 12 Crockford-base32 chars grouped
     `XXXX-XXXX-XXXX`, stored only as a SHA-256 hash, valid 7 days, revocable.
   - Codes can be copied into chat, or emailed when SMTP is configured.
   - Acceptance at `GET/POST /api/invites/:code`: the invitee picks a username
     and password; a fresh profile is created (or an existing passwordless
     profile is claimed during migration).
   - The `parent` username is reserved; exactly one parent account exists.

5. **Email is operator-configured SMTP via nodemailer.**
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`,
     `SMTP_FROM`, `APP_URL`. Blank config = no mail egress; the UI falls back to
     showing the code. This amends INV-7: egress is permitted only for the
     configured LLM and/or SMTP.
   - Invite links expire in 7 days; reset links in 1 hour, single-use, hashed.

6. **Onboarding and migration replace the PIN wizard.**
   - Fresh database (`needsSetup` = no parent account): the wizard creates the
     `parent` account with a password, then invites kids. No profiles are
     created directly by setup.
   - Legacy database (profiles + `parent_pin`, no accounts): `needsMigration`
     shows a one-time "enter your old parent PIN + choose a new parent
     password" screen. Each passwordless profile gets a claim invite the parent
     can hand out.
   - Demo mode (`SEED_DEMO_PROFILES`, dev/demo only, production default off)
     seeds linked demo accounts with known credentials and marks setup complete.

7. **Progress moves server-side.**
   - `progress(profile_id, kind, slug)` is the source of truth for completed
     challenges and opened lessons. `POST /api/challenges/:slug/check` records a
     pass; a one-time browser `localStorage` import runs on first login.

8. **Authorization is session-derived.**
   - `GET /api/profiles` is parent-only; kids use `GET /api/auth/me`.
   - Every `profileId` supplied by a kid must equal its session profile.
   - Parent-only: profile CRUD, invites, kid password set, mentor logs, lesson
     writes, parent settings.
   - Session-required: projects, run, mentor, agent, challenge check, progress.
   - Public: health, config, lessons/challenges reads, challenge simulate, media.

9. **Brute-force protection.**
   - Per username+IP: 5 failures in 15 minutes locks that pair for 15 minutes.
   - Auth routes: 20 requests/min/IP. Reset requests: 3/hour/account (generic
     responses, no account enumeration). Failed attempts are persisted.

## Consequences

- New runtime dependency: `nodemailer` (+ `@types/nodemailer`). Cookies are
  parsed/written with a small helper to avoid another dependency.
- `X-Parent-Pin`, `PARENT_PIN`, and the PIN change UI are removed. `lib/pin.ts`
  is retained only to verify a legacy PIN during migration.
- Response shapes stay stable where possible (INV-1); new endpoints are
  additive. Any change is documented in `ARCHITECTURE.md`.
- Docs updated in the same change: `INVARIANTS` (INV-2, INV-7, INV-15, new
  INV-16), `ARCHITECTURE`, `SECURITY`, `DEBUGGING`, `README`, `UI-SPEC`, env
  examples.
- Not in v1: multiple parent accounts, impersonation, email verification,
  OAuth, WebSocket sessions.

## Build runbook

1. Schema: `accounts`, `sessions`, `invites`, `password_resets`,
   `login_attempts`, `progress`; additive `profiles.account_id` and
   `invites.profile_id` migrations.
2. `lib/password.ts` (hash/verify/policy/common list), `lib/session.ts`
   (create/lookup/rolling/delete, cookie parse/write), `lib/mailer.ts`.
3. Routes: `auth.ts`, `invites.ts`, `progress.ts`; rewrite `setup.ts`,
   `parent.ts`, guards in `http.ts`; scope `projects.ts`, `mentor.ts`,
   `agent.ts`, `challenges.ts`, `run.ts`, `profiles.ts`, `lessons.ts`.
4. Seed: remove PIN resolution; demo accounts; legacy migration detection.
5. Web: `AuthProvider`, `Login`, `Join`, `Reset`, `Migration`; rewrite
   `SetupWizard`; rework `App`, `AppShell`, `Parent`, `ProfilesTab`,
   `SettingsTab`, add `InvitesTab`, `PasswordLesson`; switch progress reads.
6. Docs/env as above.
7. Verify: `npm ci` both apps → typecheck → build → live smoke on a free port
   covering setup, login, invite create/accept, progress, parent reset, and
   unauthenticated 401s.
