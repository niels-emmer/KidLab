export type Tier = "explorer" | "builder";
export type LessonTier = Tier | "both";

export interface ProjectFiles {
  html: string;
  css: string;
  js: string;
  /**
   * Persisted sandbox model (Turtle program, Step list, Rule, Page tree).
   * Optional and backward-compatible: old projects simply have no state. The
   * server caps it (docs/INVARIANTS.md INV-25), so treat it as untrusted data.
   */
  state?: Record<string, unknown> | null;
}

export interface Profile {
  id: string;
  name: string;
  avatar: string;
  tier: Tier;
  dailyAiLimit: number;
  createdAt: string;
  aiUsedToday: number;
}

export interface ProjectSummary {
  id: string;
  title: string;
  template: string;
  updatedAt: string;
}

export interface Project {
  id: string;
  profileId: string;
  title: string;
  template: string;
  files: ProjectFiles;
  /** Where the project came from: a lesson, a challenge, or the gallery. */
  sourceKind: ProjectSourceKind;
  /** Lesson/challenge slug, or the gallery template id (null when unknown). */
  sourceSlug: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ProjectSourceKind = "lesson" | "challenge" | "template";

export interface Version {
  id: string;
  label: string;
  createdAt: string;
}

export interface DiagramNode {
  id: string;
  label: string;
}

export interface DiagramEdge {
  from: string;
  to: string;
  label?: string;
}

export interface LessonDiagram {
  title?: string;
  steps?: string[];
  nodes?: DiagramNode[];
  edges?: DiagramEdge[];
}

export interface LessonStarter {
  title: string;
  files: ProjectFiles;
}

/**
 * KidLab 2.1 "A closer look": a short concept paragraph plus a small examples
 * table, rendered directly under "The big idea". Authored in the API seed.
 */
export interface LessonConcept {
  intro: string;
  headers: string[];
  rows: string[][];
}

export interface Lesson {
  id: string;
  slug: string;
  title: string;
  summary: string;
  tier: LessonTier;
  order: number;
  contentMd: string;
  diagram: LessonDiagram | null;
  videoUrl: string | null;
  videoPath: string | null;
  starter: LessonStarter;
  kind?: LessonKind;
  /** Challenge slugs that continue this lesson; the first is the primary mission. */
  challengeSlugs?: string[];
  /** The one primary Make: a gallery template id, or 'starter' for its own files. */
  makeTemplateId?: string | null;
  /** Extra "another way" Make projects, in display order. */
  alternativeTemplateIds?: string[];
  /** Road to Coding (2.0): chapter grouping and gating exercises. */
  chapterSlug?: string | null;
  chapterPosition?: number | null;
  requiredChallengeSlugs?: string[];
  /** P3: per-profile Q&A state, present when the session has a learner profile. */
  ask?: LessonAskState;
  heroArt?: string | null;
  /** KidLab 2.1 "A closer look" concept block. */
  concept?: LessonConcept | null;
}

export interface ChallengeSummary {
  id: string;
  slug: string;
  title: string;
  summary: string;
  tier: LessonTier;
  order: number;
  kind?: ChallengeKind;
  /** Per-challenge Make override; null means "use the kind default". */
  makeTemplateId?: string | null;
  completed?: boolean;
}

/** P3 — per-profile "Ask about this lesson" state. */
export interface LessonAskState {
  used: number;
  limit: number;
  remaining: number;
  dailyUsed: number;
  dailyLimit: number;
  dailyRemaining: number;
}

export interface LessonAskResponse {
  reply: string;
  provider: "llm";
  remaining: number;
  limit: number;
  used: number;
  dailyRemaining: number;
  dailyLimit: number;
  usage: MentorUsage;
  logId: string;
}

// --- Road to Coding (2.0) ---------------------------------------------------

export type RoadLessonState = "locked" | "available" | "in-progress" | "mastered";
export type RoadChapterState = "complete" | "current" | "locked";

export interface RoadStatus {
  id: string;
  name: string;
  meaning: string;
}

export interface RoadLesson {
  slug: string;
  title: string;
  position: number;
  state: RoadLessonState;
  understood: boolean;
  gateCount: number;
  gatesPassed: number;
  requiredChallengeSlugs: string[];
  /** For a locked lesson: the lesson whose mastery opens it. */
  unlockedBy: { slug: string; title: string } | null;
}

export interface RoadChapter {
  slug: string;
  title: string;
  themeLine: string;
  order: number;
  statusId: string;
  accent: string;
  art: string;
  state: RoadChapterState;
  progress: { done: number; total: number; percent: number };
  lessons: RoadLesson[];
}

export interface Road {
  status: RoadStatus;
  nextStatus: (RoadStatus & { lessonsAway: number }) | null;
  progress: {
    lessonsDone: number;
    lessonsTotal: number;
    exercisesDone: number;
    exercisesTotal: number;
    percent: number;
  };
  resume: {
    chapterSlug: string;
    lessonSlug: string;
    step: number;
    stepTotal: number;
  } | null;
  chapters: RoadChapter[];
  /** P4: show the one-time grandfathered status card for this profile. */
  showStatusSummary: boolean;
}

// --- Certificates (P5) ------------------------------------------------------

export interface CertificateLesson {
  slug: string;
  title: string;
}

export interface ChapterCertificatePayload {
  kind: "chapter";
  chapterSlug: string;
  chapterTitle: string;
  chapterOrder: number;
  themeLine: string;
  status: RoadStatus;
  lessons: CertificateLesson[];
  lessonCount: number;
  nextChapterTitle: string | null;
}

export interface FinalCertificatePayload {
  kind: "final";
  status: RoadStatus;
  roadTitle: string;
  chapters: Array<{
    slug: string;
    title: string;
    order: number;
    themeLine: string;
    lessons: CertificateLesson[];
  }>;
  lessonCount: number;
  exerciseCount: number;
}

export type CertificatePayload = ChapterCertificatePayload | FinalCertificatePayload;

/**
 * An issued certificate. `childName`, `statusName` and `payload` are snapshots
 * captured at issue time, so a later rename or chapter edit never changes them.
 */
export interface Certificate {
  id: string;
  profileId: string;
  kind: "chapter" | "final";
  chapterSlug: string | null;
  serial: string;
  childName: string;
  statusId: string;
  statusName: string;
  issuedAt: string;
  seenAt: string | null;
  payload: CertificatePayload;
}

export interface CertificatesResponse {
  certificates: Certificate[];
  /** The one unseen chapter certificate that should fire the overlay. */
  pending: Certificate | null;
}

export interface ParentCertificates {
  kids: Array<{ id: string; name: string; avatar: string; tier: Tier }>;
  certificates: Certificate[];
}

export interface ChallengeCheckSpec {
  id: string;
  label: string;
}

export type ChallengeKind =
  | "code"
  | "ruleworld"
  | "choice"
  | "turtle"
  | "builder"
  | "sequence"
  | "htmllab";
export type LessonKind = "code" | "unplugged";

export type PuzzleValue = string | number;

/** thingId -> property -> value */
export type PuzzleState = Record<string, Record<string, PuzzleValue>>;

export interface PuzzleThing {
  id: string;
  emoji: string;
  label: string;
}

export interface PuzzleCondition {
  thing: string;
  prop: string;
  op?: "is" | "isNot";
  value: PuzzleValue;
}

export interface PuzzleEffect {
  thing: string;
  prop: string;
  set?: PuzzleValue;
  add?: number;
}

export interface PuzzleRule {
  id: string;
  text: string;
  when?: PuzzleCondition[];
  any?: PuzzleCondition[];
  then: PuzzleEffect[];
}

export interface PuzzleWorld {
  id: string;
  label: string;
  state: PuzzleState;
  goalWhen?: PuzzleCondition[];
}

export interface RuleWorldPuzzle {
  kind: "ruleworld";
  intro: string;
  goal: string;
  things: PuzzleThing[];
  worlds: PuzzleWorld[];
  palette: PuzzleRule[];
  ticks: number;
  goalWhen?: PuzzleCondition[];
}

export interface ChoiceOption {
  id: string;
  text: string;
}

export interface ChoicePuzzle {
  kind: "choice";
  prompt: string;
  code?: string;
  language?: "javascript" | "python" | "text";
  options: ChoiceOption[];
  explain: string;
}

export type TurtleHeading = "N" | "E" | "S" | "W";

export interface TurtleCell {
  x: number;
  y: number;
}

export type TurtleCommand =
  | { op: "forward"; steps: number }
  | { op: "turn"; dir: "left" | "right" }
  | { op: "repeat"; times: number; body: TurtleCommand[] };

export type TurtleGoal =
  | { type: "reach"; x: number; y: number }
  | { type: "trail"; cells: TurtleCell[] };

export interface TurtlePuzzle {
  kind: "turtle";
  intro: string;
  grid: { w: number; h: number };
  start: { x: number; y: number; heading: TurtleHeading };
  goal: TurtleGoal;
  walls?: TurtleCell[];
  allowed: Array<"forward" | "turn" | "repeat">;
  maxSteps?: number;
}

export interface BuilderRoom {
  id: string;
  label: string;
  emoji: string;
}

export interface BuilderObject {
  id: string;
  label: string;
  emoji: string;
  room: string;
}

export interface BuilderAtom {
  id: string;
  label: string;
  subject: string;
  verb: "in" | "is" | "isNot";
  target: string;
}

export interface BuilderAction {
  id: string;
  label: string;
  verb: "move" | "join" | "go";
  subject: string;
  target: string;
}

export interface BuilderCheck {
  objectId: string;
  roomId: string;
}

export interface BuilderPuzzle {
  kind: "builder";
  intro: string;
  scene: { rooms: BuilderRoom[]; objects: BuilderObject[] };
  atoms: BuilderAtom[];
  actions: BuilderAction[];
  goal: { description: string; checks: BuilderCheck[] };
  joiner: "and" | "or" | "both";
  maxRules?: number;
}

export interface BuilderRule {
  atoms: string[];
  joiner?: "and" | "or";
  action?: string;
}

export type BuilderPlacement = Record<string, string>;

export interface SequenceItem {
  id: string;
  label: string;
  emoji: string;
}

/** Public payload: the answer key (`correctOrder`) is stripped server-side. */
export interface SequencePuzzle {
  kind: "sequence";
  prompt: string;
  items: SequenceItem[];
}

export type HtmlLabTag =
  | "header"
  | "main"
  | "footer"
  | "div"
  | "section"
  | "h1"
  | "h2"
  | "p"
  | "button"
  | "img"
  | "ul"
  | "li"
  | "span"
  | "strong"
  | "em";

export interface HtmlLabStyle {
  background?: string;
  size?: string;
}

export interface HtmlLabNode {
  id?: string;
  tag: string;
  text?: string;
  src?: string;
  style?: HtmlLabStyle;
  children?: HtmlLabNode[];
}

export interface HtmlLabPaletteItem {
  id: string;
  tag: string;
  label: string;
  emoji: string;
  text?: string;
  src?: string;
}

export interface HtmlLabZone {
  id: string;
  tag: string;
  label: string;
  parentZoneId?: string;
  accepts: string[];
  max?: number;
}

export type HtmlLabAssertion =
  | { type: "contains"; tag: string; zoneId?: string; count?: number; id?: string; label?: string }
  | { type: "childOf"; tag: string; parentTag: string; id?: string; label?: string }
  | { type: "text"; tag: string; value: string; id?: string; label?: string }
  | { type: "order"; zoneId: string; tags: string[]; id?: string; label?: string };

export interface HtmlLabStyleTarget {
  zoneId: string;
  background?: string;
  size?: string;
}

export interface HtmlLabStyles {
  enabled: boolean;
  zoneIds: string[];
  props: Array<"background" | "size">;
  target?: HtmlLabStyleTarget;
}

/** Public payload: the goal is public, and there is no hidden solution tree. */
export interface HtmlLabPuzzle {
  kind: "htmllab";
  intro: string;
  palette: HtmlLabPaletteItem[];
  zones: HtmlLabZone[];
  goal: { assertions: HtmlLabAssertion[] };
  styles?: HtmlLabStyles;
}

export type Puzzle =
  | RuleWorldPuzzle
  | ChoicePuzzle
  | TurtlePuzzle
  | BuilderPuzzle
  | SequencePuzzle
  | HtmlLabPuzzle;

export interface PuzzleTick {
  tick: number;
  state: PuzzleState;
  fired: string[];
}

export interface PuzzleTrace {
  worldId: string;
  label: string;
  ticks: PuzzleTick[];
  goalMet: boolean;
}

export interface SimulateResponse {
  kind: "ruleworld";
  ok: boolean;
  traces: PuzzleTrace[];
}

export interface TurtleFrame {
  x: number;
  y: number;
  heading: TurtleHeading;
}

export interface TurtleViolation {
  type: "wall" | "oob" | "step-limit";
  x: number;
  y: number;
}

export interface TurtleSimulateResponse {
  kind: "turtle";
  ok: boolean;
  trace: TurtleFrame[];
  end: TurtleFrame;
  violation: TurtleViolation | null;
  goalMet: boolean;
  steps: number;
}

export interface BuilderSimulateResponse {
  kind: "builder";
  ok: boolean;
  rooms: BuilderPlacement;
  whenHolds: boolean;
  goalMet: boolean;
  actionApplied: string | null;
  detail: string;
}

export interface SequenceSimulateResponse {
  kind: "sequence";
  order: string[];
}

export interface HtmlLabSimulateResponse {
  kind: "htmllab";
  ok: boolean;
  html: string;
  css: string;
  peek: string;
}

export type PuzzleSimulateResponse =
  | SimulateResponse
  | TurtleSimulateResponse
  | BuilderSimulateResponse
  | SequenceSimulateResponse
  | HtmlLabSimulateResponse;

export interface Challenge extends ChallengeSummary {
  kind: ChallengeKind;
  instructionsMd: string;
  starterFiles: ProjectFiles;
  hints: string[];
  checks: ChallengeCheckSpec[];
  puzzle: Puzzle | null;
}

export interface ChallengeCheckResult {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface ChallengeCheckResponse {
  passed: boolean;
  results: ChallengeCheckResult[];
  earnedHint: string | null;
  /** Present on choice challenges: the teaching note shown after answering. */
  explain?: string | null;
}

export interface MentorUsage {
  used: number;
  limit: number;
  remaining: number;
}

export interface MentorResponse {
  reply: string;
  provider: "llm" | "offline";
  usage: MentorUsage;
  logId: string;
}

export type MentorMode = "explain" | "debug" | "hint" | "challenge";

export interface MentorLog {
  id: string;
  profileId: string;
  mode: MentorMode | "lesson";
  kind: "mentor" | "lesson";
  provider: "llm" | "offline";
  code: ProjectFiles;
  question: string;
  lessonSlug: string | null;
  reply: string;
  createdAt: string;
}

export interface TemplateInfo {
  id: string;
  title: string;
  description: string;
  tier: LessonTier;
}

export interface AppConfig {
  llmConfigured: boolean;
  llmModel: string | null;
  defaults: { dailyAiLimit: number };
  templates: TemplateInfo[];
  media: boolean;
  /** A fresh database: show the parent-account setup wizard. */
  needsSetup: boolean;
  /** A legacy PIN install with no parent account: show the upgrade screen. */
  needsMigration: boolean;
  smtpConfigured: boolean;
  appUrlConfigured: boolean;
}

export interface AccountInfo {
  id: string;
  username: string;
  email: string | null;
  role: "kid" | "parent";
}

export interface AuthState {
  account: AccountInfo | null;
  profile: Profile | null;
}

export interface AdminProfile extends Profile {
  hasAccount: boolean;
  accountId: string | null;
  username: string | null;
  email: string | null;
  /** P4: derived from completed chapters. */
  status: RoadStatus;
}

export interface Invite {
  id: string;
  name: string;
  avatar: string;
  tier: Tier;
  email: string | null;
  status: "pending" | "used" | "revoked" | "expired";
  createdAt: string;
  expiresAt: string;
  usedAt: string | null;
  profileId: string | null;
}

export interface CreatedInvite {
  id: string;
  code: string;
  name: string;
  avatar: string;
  tier: Tier;
  email: string | null;
  expiresAt: string;
  emailSent: boolean;
}

export interface InvitePreview {
  name: string;
  avatar: string;
  tier: Tier;
  emailHint: string | null;
  expiresAt: string;
  claim: boolean;
}

export interface PasswordRuleState {
  id: string;
  label: string;
  hint: string;
  passed: boolean;
}

export interface PasswordCheck {
  ok: boolean;
  issues: PasswordRuleState[];
}

export interface ProgressSummary {
  challenges: string[];
  lessons: string[];
}

export interface RunResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  durationMs: number;
  timedOut: boolean;
}

export interface HealthStatus {
  status: string;
  uptime: number;
  version: string;
}

export interface AgentPlanStep {
  id: string;
  title: string;
  detail: string;
}

export interface AgentDiff {
  id: string;
  file: Exclude<keyof ProjectFiles, "state">;
  summary: string;
  unifiedDiff: string;
  newContent: string;
}

export interface AgentTest {
  id: string;
  description: string;
  passed: boolean;
  detail: string;
}

export type AgentResponse =
  | { stage: "plan"; plan: AgentPlanStep[]; questions: string[] }
  | { stage: "diff"; diffs: AgentDiff[] }
  | { stage: "test"; tests: AgentTest[]; passed: boolean };

export type ConfigSource = "settings" | "env" | "none";

export interface LlmProviderPreset {
  id: string;
  label: string;
  baseUrl: string;
  modelHint: string;
}

export interface ParentRuntimeStatus {
  providers: LlmProviderPreset[];
  llm: {
    provider: string;
    baseUrl: string;
    model: string;
    configured: boolean;
    source: ConfigSource;
    overridden: boolean;
    apiKeySet: boolean;
    apiKeySource: ConfigSource;
  };
  email: {
    host: string;
    port: number;
    secure: boolean;
    user: string;
    from: string;
    configured: boolean;
    source: ConfigSource;
    overridden: boolean;
    passSet: boolean;
  };
  links: {
    value: string;
    configured: boolean;
    source: ConfigSource;
  };
  server: {
    trustProxy: "env" | "off" | "socket" | "1" | "2";
    sessionTtlDays: number;
    cookieSecure: "auto" | "on" | "off";
    demoProfiles: boolean;
    sandboxTimeoutMs: number;
    sandboxMaxMemoryMb: number;
    rateLimitRunMax: number;
    rateLimitMentorMax: number;
  };
}

export interface ParentRuntimeUpdate {
  llm?: {
    provider?: string | null;
    baseUrl?: string | null;
    apiKey?: string | null;
    model?: string | null;
  };
  smtp?: {
    host?: string | null;
    port?: number | null;
    secure?: boolean | null;
    user?: string | null;
    pass?: string | null;
    from?: string | null;
  };
  appUrl?: string | null;
  network?: { trustProxy?: "off" | "socket" | "1" | "2" | null };
  session?: {
    ttlDays?: number | null;
    cookieSecure?: "auto" | "on" | "off" | null;
  };
  seed?: { demoProfiles?: boolean | null };
  sandbox?: { timeoutMs?: number | null; maxMemoryMb?: number | null };
  rateLimit?: { runMax?: number | null; mentorMax?: number | null };
}

export interface ParentSettings {
  llmConfigured: boolean;
  llmModel: string | null;
  dailyAiLimitDefault: number;
  lessonQuestionsPerLesson: number;
  lessonQuestionsDaily: number;
  smtpConfigured: boolean;
  appUrlConfigured: boolean;
  leaderboardEnabled: boolean;
  version: string;
  runtime: ParentRuntimeStatus;
}

export interface LeaderboardRow {
  profileId: string;
  name: string;
  avatar: string;
  tier: Tier;
  points: number;
  rank: number;
}

export interface FamilyStatsProfile {
  id: string;
  name: string;
  avatar: string;
  tier: Tier;
  pointsWeek: number;
  pointsAllTime: number;
  lessons: number;
  challenges: number;
  projects: number;
  activeDays: number;
  aiUsedToday: number;
  aiUsedTotal: number;
  lastActiveAt: string | null;
}

export interface FamilyStats {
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
}

export type ScoreWindow = "week" | "month" | "all";

export type ActivityKind =
  | "lesson"
  | "challenge"
  | "project"
  | "version"
  | "agent_test"
  | "streak"
  | "lesson_mastered"
  | "chapter"
  | "road";

export interface ScoreBadge {
  id: string;
  label: string;
  description: string;
  earnedAt: string | null;
}

export interface NextBadge {
  id: string;
  label: string;
  progress: number;
  target: number;
}

export interface ScorePlayer {
  profileId: string;
  name: string;
  avatar: string;
  tier: Tier;
  points: number;
  rank: number;
  streakDays: number;
  isMe: boolean;
  /** P4: derived from completed chapters. */
  status: RoadStatus;
}

export interface Scoreboard {
  window: ScoreWindow;
  startsAt: string;
  endsAt: string;
  updatedAt: string;
  me: {
    profileId: string;
    name: string;
    avatar: string;
    tier: Tier;
    points: number;
    rank: number;
    streakDays: number;
    badges: ScoreBadge[];
    nextBadge: NextBadge | null;
    status: RoadStatus;
  };
  players: ScorePlayer[];
  champion: { profileId: string; name: string; weekStart: string; points: number } | null;
  leaderboardEnabled: boolean;
}

export interface TimelineEvent {
  kind: ActivityKind;
  slug: string;
  title: string;
  points: number;
  at: string;
}

export interface TimelineDay {
  date: string;
  total: number;
  events: TimelineEvent[];
}

export interface Timeline {
  days: TimelineDay[];
  totals: {
    points: number;
    lessons: number;
    challenges: number;
    projects: number;
    activeDays: number;
  };
  byKind: Record<ActivityKind, number>;
}

export class ApiError extends Error {
  status: number;
  body: unknown;

  constructor(status: number, message: string, body?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const API_BASE = "/api";

function extractError(data: unknown, status: number): string {
  // Prefer friendly, kid-safe status messages over raw server strings.
  if (status === 401) return "That username or password didn't match. Try again.";
  if (status === 403) return "You can only do that in your own space.";
  if (status === 404) return "We couldn't find that.";
  if (status === 429) return "Too many tries. Wait a moment, then try again.";
  if (status >= 500) return "The KidLab server had a problem. Please try again.";

  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    if (record.error && typeof record.error === "object") {
      const err = record.error as Record<string, unknown>;
      if (typeof err.message === "string" && err.message.trim()) return err.message;
    }
    if (typeof record.error === "string" && record.error !== "forbidden") return record.error;
    if (typeof record.message === "string") return record.message;
  }
  if (typeof data === "string" && data.trim() && data.trim().toLowerCase() !== "forbidden") {
    return data;
  }
  return `Something went wrong (${status}).`;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, { credentials: "same-origin", ...init, headers });
  } catch {
    throw new ApiError(0, "Can't reach the KidLab server. Is it running?");
  }

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!res.ok) {
    throw new ApiError(res.status, extractError(data, res.status), data);
  }

  return data as T;
}

/** Parent-only calls still go through the session cookie; kept for readability. */
function parentFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  return request<T>(path, init);
}

function jsonBody(body: unknown): RequestInit {
  return { method: "POST", body: JSON.stringify(body) };
}

/**
 * P5: a completed exercise or understand-press can issue a chapter certificate.
 * The overlay listens for this event and re-reads `/certificates`, so it appears
 * on the page the child is already on.
 */
export function notifyProgressChanged(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event("kidlab:progress"));
}

export const api = {
  health: () => request<HealthStatus>("/health"),
  config: () => request<AppConfig>("/config"),

  // --- Auth ---------------------------------------------------------------
  login: (username: string, password: string) =>
    request<AuthState>("/auth/login", jsonBody({ username, password })),
  logout: () => request<{ ok: true }>("/auth/logout", { method: "POST" }),
  me: () => request<AuthState>("/auth/me"),
  changePassword: (body: { currentPassword: string; newPassword: string }) =>
    request<{ ok: true }>("/auth/password/change", jsonBody(body)),
  checkPassword: (body: { password: string; username?: string; name?: string; email?: string }) =>
    request<PasswordCheck>("/auth/password/check", jsonBody(body)),
  requestReset: (username: string) =>
    request<{ ok: true }>("/auth/password/reset-request", jsonBody({ username })),
  resetPassword: (token: string, newPassword: string) =>
    request<{ ok: true }>("/auth/password/reset", jsonBody({ token, newPassword })),

  // --- First-run / migration ---------------------------------------------
  setup: (parentPassword: string, setupToken: string) =>
    request<{ ok: true; account: AccountInfo | null }>(
      "/setup",
      jsonBody({ parentPassword, setupToken }),
    ),
  migrate: (pin: string, parentPassword: string) =>
    request<{
      ok: true;
      claims: Array<{ profileId: string; name: string; avatar: string; tier: Tier; code: string; expiresAt: string }>;
    }>("/setup/migrate", jsonBody({ pin, parentPassword })),

  // --- Profiles -----------------------------------------------------------
  listProfiles: () => parentFetch<AdminProfile[]>("/profiles"),
  createProfile: (body: {
    name: string;
    avatar: string;
    tier: Tier;
    dailyAiLimit?: number;
  }) => parentFetch<AdminProfile>("/profiles", jsonBody(body)),
  updateProfile: (id: string, body: Partial<Pick<Profile, "name" | "avatar" | "tier" | "dailyAiLimit">>) =>
    parentFetch<AdminProfile>(`/profiles/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  deleteProfile: (id: string) => parentFetch<{ ok: true }>(`/profiles/${id}`, { method: "DELETE" }),
  claimProfile: (id: string) =>
    parentFetch<{ ok: true; code: string; expiresAt: string }>(`/parent/profiles/${id}/claim`, {
      method: "POST",
    }),
  setKidPassword: (accountId: string, newPassword: string) =>
    parentFetch<{ ok: true }>(`/parent/accounts/${accountId}/password`, jsonBody({ newPassword })),

  listProjects: (profileId: string) => request<ProjectSummary[]>(`/profiles/${profileId}/projects`),
  getProject: (id: string) => request<Project>(`/projects/${id}`),
  createProject: (body: {
    profileId: string;
    title: string;
    template: string;
    files: ProjectFiles;
    sourceKind?: ProjectSourceKind;
    sourceSlug?: string | null;
  }) => request<Project>("/projects", jsonBody(body)),
  updateProject: (id: string, body: { title?: string; files?: ProjectFiles }) =>
    request<Project>(`/projects/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  deleteProject: (id: string) => request<{ ok: true }>(`/projects/${id}`, { method: "DELETE" }),

  listVersions: (id: string) => request<Version[]>(`/projects/${id}/versions`),
  createVersion: (id: string, label?: string) =>
    request<Version>(`/projects/${id}/versions`, jsonBody({ label })),
  restoreVersion: (id: string, versionId: string) =>
    request<Project>(`/projects/${id}/versions/${versionId}/restore`, { method: "POST" }),

  listLessons: (tier?: LessonTier) =>
    request<Lesson[]>(tier ? `/lessons?tier=${encodeURIComponent(tier)}` : "/lessons"),
  getLesson: (slug: string) => request<Lesson>(`/lessons/${encodeURIComponent(slug)}`),
  askLesson: (slug: string, question: string) =>
    request<LessonAskResponse>(`/lessons/${encodeURIComponent(slug)}/ask`, jsonBody({ question })),
  createLesson: (body: unknown) => parentFetch<Lesson>("/lessons", jsonBody(body)),
  updateLesson: (id: string, body: unknown) =>
    parentFetch<Lesson>(`/lessons/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  deleteLesson: (id: string) => parentFetch<{ ok: true }>(`/lessons/${id}`, { method: "DELETE" }),

  listChallenges: (tier?: LessonTier) =>
    request<ChallengeSummary[]>(
      tier ? `/challenges?tier=${encodeURIComponent(tier)}` : "/challenges",
    ),
  getChallenge: (slug: string) =>
    request<Challenge>(`/challenges/${encodeURIComponent(slug)}`),
  checkChallenge: async (
    slug: string,
    files: ProjectFiles,
    extra?: {
      ruleIds?: string[];
      ticks?: number;
      choiceId?: string;
      commands?: TurtleCommand[];
      objects?: BuilderPlacement;
      rule?: BuilderRule;
      order?: string[];
      tree?: HtmlLabNode[];
    },
  ) => {
    const result = await request<ChallengeCheckResponse>(
      `/challenges/${encodeURIComponent(slug)}/check`,
      {
        // The contract names the body `{files}`; the behaviour notes say `{html,css,js}`.
        // Send both shapes so either API reader is satisfied.
        method: "POST",
        body: JSON.stringify({ ...files, files, ...(extra ?? {}) }),
      },
    );
    notifyProgressChanged();
    return result;
  },
  simulateChallenge: (slug: string, ruleIds: string[], ticks?: number) =>
    request<SimulateResponse>(`/challenges/${encodeURIComponent(slug)}/simulate`, {
      method: "POST",
      body: JSON.stringify({ ruleIds, ...(ticks ? { ticks } : {}) }),
    }),
  simulatePuzzle: (
    slug: string,
    body: {
      commands?: TurtleCommand[];
      objects?: BuilderPlacement;
      rule?: BuilderRule;
      order?: string[];
      tree?: HtmlLabNode[];
    },
  ) =>
    request<PuzzleSimulateResponse>(`/challenges/${encodeURIComponent(slug)}/simulate`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  // --- Progress -----------------------------------------------------------
  getProgress: () => request<ProgressSummary>("/progress"),
  markProgress: async (kind: "challenge" | "lesson", slug: string) => {
    const result = await request<{ ok: true; mastered: boolean | null }>(
      "/progress",
      jsonBody({ kind, slug }),
    );
    notifyProgressChanged();
    return result;
  },
  /** The derived Road state for this profile (chapters, states, resume, status). */
  getRoad: () => request<Road>("/road"),
  markRoadSummarySeen: () => request<{ ok: true }>("/road/summary-seen", { method: "POST" }),

  // --- Certificates (P5) --------------------------------------------------
  getCertificates: () => request<CertificatesResponse>("/certificates"),
  getCertificate: (id: string) =>
    request<{ certificate: Certificate }>(`/certificates/${encodeURIComponent(id)}`),
  markCertificateSeen: (id: string) =>
    request<{ ok: true }>(`/certificates/${encodeURIComponent(id)}/seen`, { method: "POST" }),
  parentCertificates: (profileId?: string) =>
    parentFetch<ParentCertificates>(
      profileId
        ? `/parent/certificates?profileId=${encodeURIComponent(profileId)}`
        : "/parent/certificates",
    ),
  importProgress: (body: { challenges?: string[]; lessons?: string[] }) =>
    request<{ ok: true; imported: number }>("/progress/import", jsonBody(body)),

  run: (body: { language: string; code: string; stdin?: string }) =>
    request<RunResult>("/run", jsonBody(body)),

  mentor: (body: {
    profileId: string;
    mode: MentorMode;
    message?: string;
    code: ProjectFiles;
    consoleOutput?: string;
    lessonSlug?: string;
  }) => request<MentorResponse>("/mentor", jsonBody(body)),
  mentorLogs: (profileId?: string) =>
    parentFetch<MentorLog[]>(
      profileId ? `/mentor/logs?profileId=${encodeURIComponent(profileId)}` : "/mentor/logs",
    ),

  agent: (body: {
    profileId: string;
    stage: "plan" | "diff" | "test";
    spec?: string;
    code?: ProjectFiles;
    approvedDiffIds?: string[];
    consoleOutput?: string;
    projectId?: string;
  }) => request<AgentResponse>("/agent", jsonBody(body)),

  // --- Trophies -----------------------------------------------------------
  scoreboard: (window: ScoreWindow = "week") =>
    request<Scoreboard>(`/scoreboard?window=${window}`),
  scoreboardTimeline: (window: ScoreWindow = "week") =>
    request<Timeline>(`/scoreboard/timeline?window=${window}`),
  scoreboardBadges: () => request<ScoreBadge[]>("/scoreboard/badges"),

  // --- Invites ------------------------------------------------------------
  listInvites: () => parentFetch<Invite[]>("/invites"),
  createInvite: (body: { name: string; avatar: string; tier: Tier; email?: string }) =>
    parentFetch<{ ok: true; invite: CreatedInvite }>("/invites", jsonBody(body)),
  revokeInvite: (id: string) => parentFetch<{ ok: true }>(`/invites/${id}`, { method: "DELETE" }),
  previewInvite: (code: string) =>
    request<InvitePreview>(`/invites/${encodeURIComponent(code)}`),
  acceptInvite: (code: string, username: string, password: string) =>
    request<AuthState>(`/invites/${encodeURIComponent(code)}/accept`, jsonBody({ username, password })),

  // --- Parent settings ----------------------------------------------------
  parentSettings: () => parentFetch<ParentSettings>("/parent/settings"),
  updateParentSettings: (body: {
    dailyAiLimitDefault?: number;
    leaderboardEnabled?: boolean;
    lessonQuestionsPerLesson?: number;
    runtime?: ParentRuntimeUpdate;
  }) =>
    parentFetch<{ ok: true }>("/parent/settings", {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  sendTestEmail: (to: string) =>
    parentFetch<{ ok: true }>("/parent/settings/test-email", jsonBody({ to })),

  // --- Parent stats & preview --------------------------------------------
  parentStats: () => parentFetch<FamilyStats>("/parent/stats"),
  startPreview: (tier: Tier) =>
    parentFetch<{ ok: true; tier: Tier; profile: Profile }>("/parent/preview", jsonBody({ tier })),
  exitPreview: () => parentFetch<{ ok: true }>("/parent/preview", { method: "DELETE" }),
};
