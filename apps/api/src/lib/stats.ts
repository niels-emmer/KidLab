/**
 * Family-wide usage statistics for the Grown-ups area.
 *
 * Everything here is derived from local tables. Nothing is fetched from the
 * network, so the version string is the built `APP_VERSION` and the release link
 * simply points at the project's GitHub tags. Hidden preview profiles are left
 * out of every count and leaderboard.
 */
import { env } from '../env';
import { getDb, schema } from '../db';
import {
  CHAMPION_BONUS,
  getLeaderboardEnabled,
  utcDateKey,
  weekStartKey,
  weekStartMs,
} from './gamification';
import { previewProfileIds } from './preview';
import { dayKey } from './store';

const DAY_MS = 86_400_000;
export const REPO_URL = 'https://github.com/niels-emmer/becoming-neo';

export type LeaderboardRow = {
  profileId: string;
  name: string;
  avatar: string;
  tier: 'explorer' | 'builder';
  points: number;
  rank: number;
};

export type FamilyStatsProfile = {
  id: string;
  name: string;
  avatar: string;
  tier: 'explorer' | 'builder';
  pointsWeek: number;
  pointsAllTime: number;
  lessons: number;
  challenges: number;
  projects: number;
  activeDays: number;
  aiUsedToday: number;
  aiUsedTotal: number;
  lastActiveAt: string | null;
};

export type FamilyStats = {
  version: string;
  repoUrl: string;
  releaseUrl: string;
  generatedAt: string;
  counts: {
    accounts: number;
    kids: number;
    parents: number;
    learners: number;
    linkedLearners: number;
    pendingInvites: number;
    lessons: number;
    challenges: number;
  };
  usage: {
    aiToday: number;
    aiLast7Days: number;
    aiLast30Days: number;
    aiTotal: number;
    mentorLogs: number;
    mentorLlm: number;
    mentorOffline: number;
    pointsWeek: number;
    pointsAllTime: number;
    lessonsCompleted: number;
    challengesPassed: number;
    projectsCreated: number;
    activeLearners7Days: number;
    activeLearners30Days: number;
  };
  leaderboard: {
    enabled: boolean;
    weekStart: string;
    weekTop: LeaderboardRow[];
    allTimeTop: LeaderboardRow[];
    champion: {
      profileId: string;
      name: string;
      avatar: string;
      weekStart: string;
      points: number;
    } | null;
  };
  profiles: FamilyStatsProfile[];
};

interface Aggregate {
  pointsWeek: number;
  pointsAllTime: number;
  lessons: number;
  challenges: number;
  projects: number;
  activeDays: Set<string>;
  active7: boolean;
  active30: boolean;
  aiUsedToday: number;
  aiUsedTotal: number;
  lastActiveAt: number | null;
}

function rankRows(
  profiles: typeof schema.profiles.$inferSelect[],
  points: (id: string) => number,
  limit: number,
): LeaderboardRow[] {
  const ordered = profiles
    .map((profile) => ({ profile, points: points(profile.id) }))
    .sort((a, b) => b.points - a.points || a.profile.name.localeCompare(b.profile.name));
  let rank = 0;
  let previous: number | null = null;
  return ordered.slice(0, limit).map((row, index) => {
    if (previous === null || row.points !== previous) {
      rank = index + 1;
      previous = row.points;
    }
    return {
      profileId: row.profile.id,
      name: row.profile.name,
      avatar: row.profile.avatar,
      tier: row.profile.tier,
      points: row.points,
      rank,
    };
  });
}

export function buildFamilyStats(now = Date.now()): FamilyStats {
  const db = getDb();
  const hidden = previewProfileIds();

  const accounts = db.select().from(schema.accounts).all();
  const profiles = db
    .select()
    .from(schema.profiles)
    .all()
    .filter((profile) => !profile.isPreview);
  const events = db
    .select()
    .from(schema.activityEvents)
    .all()
    .filter((event) => !hidden.has(event.profileId));
  const usage = db
    .select()
    .from(schema.aiUsage)
    .all()
    .filter((row) => !hidden.has(row.profileId));
  const mentorLogs = db
    .select()
    .from(schema.mentorLogs)
    .all()
    .filter((row) => !hidden.has(row.profileId));
  const wins = db
    .select()
    .from(schema.weeklyChampions)
    .all()
    .filter((win) => !hidden.has(win.profileId));
  const invites = db.select().from(schema.invites).all();
  const projects = db
    .select()
    .from(schema.projects)
    .all()
    .filter((project) => !hidden.has(project.profileId));

  const today = dayKey(new Date(now));
  const key7 = dayKey(new Date(now - 6 * DAY_MS));
  const key30 = dayKey(new Date(now - 29 * DAY_MS));
  const weekStart = weekStartMs(now);
  const weekEnd = weekStart + 7 * DAY_MS;
  const currentWeek = weekStartKey(now);

  const aggregates = new Map<string, Aggregate>();
  for (const profile of profiles) {
    aggregates.set(profile.id, {
      pointsWeek: 0,
      pointsAllTime: 0,
      lessons: 0,
      challenges: 0,
      projects: 0,
      activeDays: new Set(),
      active7: false,
      active30: false,
      aiUsedToday: 0,
      aiUsedTotal: 0,
      lastActiveAt: null,
    });
  }

  for (const event of events) {
    const agg = aggregates.get(event.profileId);
    if (!agg) continue;
    agg.pointsAllTime += event.points;
    if (event.createdAt >= weekStart && event.createdAt < weekEnd) agg.pointsWeek += event.points;
    // `lesson` is the pre-2.0 history row; `lesson_mastered` is the 2.0 award.
    // Both mean "a lesson was finished", so the family dashboard must count both.
    if (event.kind === 'lesson' || event.kind === 'lesson_mastered') agg.lessons += 1;
    if (event.kind === 'challenge') agg.challenges += 1;
    if (event.kind === 'project') agg.projects += 1;
    agg.activeDays.add(utcDateKey(event.createdAt));
    if (event.createdAt >= now - 7 * DAY_MS) agg.active7 = true;
    if (event.createdAt >= now - 30 * DAY_MS) agg.active30 = true;
    agg.lastActiveAt =
      agg.lastActiveAt === null ? event.createdAt : Math.max(agg.lastActiveAt, event.createdAt);
  }

  for (const win of wins) {
    const agg = aggregates.get(win.profileId);
    if (agg) agg.pointsAllTime += CHAMPION_BONUS;
  }

  for (const row of usage) {
    const agg = aggregates.get(row.profileId);
    if (!agg) continue;
    agg.aiUsedTotal += row.count;
    if (row.day === today) agg.aiUsedToday += row.count;
  }

  const profilesById = new Map(profiles.map((profile) => [profile.id, profile]));
  const view: FamilyStatsProfile[] = profiles
    .map((profile) => {
      const agg = aggregates.get(profile.id);
      if (!agg) throw new Error('missing aggregate');
      return {
        id: profile.id,
        name: profile.name,
        avatar: profile.avatar,
        tier: profile.tier,
        pointsWeek: agg.pointsWeek,
        pointsAllTime: agg.pointsAllTime,
        lessons: agg.lessons,
        challenges: agg.challenges,
        projects: agg.projects,
        activeDays: agg.activeDays.size,
        aiUsedToday: agg.aiUsedToday,
        aiUsedTotal: agg.aiUsedTotal,
        lastActiveAt: agg.lastActiveAt === null ? null : new Date(agg.lastActiveAt).toISOString(),
      };
    })
    .sort((a, b) => b.pointsAllTime - a.pointsAllTime || a.name.localeCompare(b.name));

  const sum = (pick: (agg: Aggregate) => number): number =>
    [...aggregates.values()].reduce((total, agg) => total + pick(agg), 0);

  const aiToday = usage.filter((row) => row.day === today).reduce((n, row) => n + row.count, 0);
  const ai7 = usage.filter((row) => row.day >= key7).reduce((n, row) => n + row.count, 0);
  const ai30 = usage.filter((row) => row.day >= key30).reduce((n, row) => n + row.count, 0);

  const latestWin = wins
    .filter((win) => win.weekStart < currentWeek)
    .sort((a, b) => b.weekStart.localeCompare(a.weekStart))[0];
  const championProfile = latestWin ? profilesById.get(latestWin.profileId) : undefined;

  return {
    version: env.version,
    repoUrl: REPO_URL,
    releaseUrl: `${REPO_URL}/releases/tag/v${env.version.replace(/^v/, '')}`,
    generatedAt: new Date(now).toISOString(),
    counts: {
      accounts: accounts.length,
      kids: accounts.filter((account) => account.role === 'kid').length,
      parents: accounts.filter((account) => account.role === 'parent').length,
      learners: profiles.length,
      linkedLearners: profiles.filter((profile) => profile.accountId !== null).length,
      pendingInvites: invites.filter(
        (invite) => !invite.usedAt && !invite.revokedAt && invite.expiresAt > now,
      ).length,
      lessons: db.select().from(schema.lessons).all().length,
      challenges: db.select().from(schema.challenges).all().length,
    },
    usage: {
      aiToday,
      aiLast7Days: ai7,
      aiLast30Days: ai30,
      aiTotal: usage.reduce((n, row) => n + row.count, 0),
      mentorLogs: mentorLogs.length,
      mentorLlm: mentorLogs.filter((row) => row.provider === 'llm').length,
      mentorOffline: mentorLogs.filter((row) => row.provider === 'offline').length,
      pointsWeek: sum((agg) => agg.pointsWeek),
      pointsAllTime: sum((agg) => agg.pointsAllTime),
      lessonsCompleted: sum((agg) => agg.lessons),
      challengesPassed: sum((agg) => agg.challenges),
      projectsCreated: projects.length,
      activeLearners7Days: [...aggregates.values()].filter((agg) => agg.active7).length,
      activeLearners30Days: [...aggregates.values()].filter((agg) => agg.active30).length,
    },
    leaderboard: {
      enabled: getLeaderboardEnabled(db),
      weekStart: currentWeek,
      weekTop: rankRows(profiles, (id) => aggregates.get(id)?.pointsWeek ?? 0, 5),
      allTimeTop: rankRows(profiles, (id) => aggregates.get(id)?.pointsAllTime ?? 0, 5),
      champion:
        latestWin && championProfile
          ? {
              profileId: championProfile.id,
              name: championProfile.name,
              avatar: championProfile.avatar,
              weekStart: latestWin.weekStart,
              points: latestWin.points,
            }
          : null,
    },
    profiles: view,
  };
}
