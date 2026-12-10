/**
 * Rule-world: a tiny declarative simulator for pre-syntax logic challenges.
 *
 * A challenge author describes a set of "things" (door, cat, sun), a set of
 * fixture worlds (starting states), and a palette of candidate rules. The
 * learner picks rules and puts them in an order; we run the resulting program
 * over every fixture for N ticks and ask whether each world reaches its goal.
 *
 * Design constraints:
 *  - No eval, no regex, no user-authored code. Everything is data, so a
 *    malformed puzzle fails loudly instead of executing anything.
 *  - Deterministic: same puzzle + same rule order => same trace, always.
 *  - Semantics are deliberately simple enough to explain to a 9-year-old:
 *    "At the start of each tick we check every rule's WHEN. Everything that is
 *    true fires together. Then we look at the world again."
 *
 * Keep this file dependency-free. It is the single source of truth for grading
 * and for the client's preview animation.
 */

export type RWValue = string | number;

export interface RWThing {
  id: string;
  emoji: string;
  label: string;
}

/** thingId -> property -> value */
export type RWState = Record<string, Record<string, RWValue>>;

export interface RWWorld {
  id: string;
  label: string;
  state: RWState;
  /** Optional per-world goal; falls back to the puzzle goal. */
  goalWhen?: RWCondition[];
}

export interface RWCondition {
  thing: string;
  prop: string;
  /** 'is' (default) or 'isNot' — the only place NOT is expressed. */
  op?: 'is' | 'isNot';
  value: RWValue;
}

export interface RWEffect {
  thing: string;
  prop: string;
  /** Assign a value. */
  set?: RWValue;
  /** Or add to a numeric property (used for loops and counters). */
  add?: number;
}

export interface RWRule {
  id: string;
  /** Human sentence shown on the card, e.g. "WHEN the door is OPEN → the cat goes OUTSIDE". */
  text: string;
  /** All of these must hold (AND). */
  when?: RWCondition[];
  /** At least one of these must hold (OR). Empty/absent means "no OR clause". */
  any?: RWCondition[];
  then: RWEffect[];
}

export interface RWPuzzle {
  kind: 'ruleworld';
  intro: string;
  goal: string;
  things: RWThing[];
  worlds: RWWorld[];
  /** Display order of the cards. The learner chooses a subset and an order. */
  palette: RWRule[];
  /** Default tick count for a try. */
  ticks: number;
  /** Goal applied to every world that does not override it. */
  goalWhen?: RWCondition[];
  /** Author's reference solution; used for hints, never for grading. */
  answer?: string[];
}

export interface RWTick {
  tick: number;
  state: RWState;
  /** Rule ids that fired this tick, in application order. */
  fired: string[];
}

export interface RWTrace {
  worldId: string;
  label: string;
  ticks: RWTick[];
  goalMet: boolean;
}

export interface RWResult {
  ok: boolean;
  traces: RWTrace[];
}

export const MAX_TICKS = 12;
export const MAX_ACTIVE_RULES = 8;

function cloneState(state: RWState): RWState {
  const out: RWState = {};
  for (const thingId of Object.keys(state)) {
    out[thingId] = { ...state[thingId] };
  }
  return out;
}

function read(state: RWState, thing: string, prop: string): RWValue | undefined {
  return state[thing]?.[prop];
}

function holds(cond: RWCondition, state: RWState): boolean {
  const actual = read(state, cond.thing, cond.prop);
  if (actual === undefined) return false;
  const equal = String(actual).trim().toLowerCase() === String(cond.value).trim().toLowerCase();
  return cond.op === 'isNot' ? !equal : equal;
}

/** A rule fires when all `when` conditions hold and, if given, any `any` holds. */
export function ruleFires(rule: RWRule, state: RWState): boolean {
  for (const cond of rule.when ?? []) {
    if (!holds(cond, state)) return false;
  }
  const any = rule.any ?? [];
  if (any.length > 0 && !any.some((cond) => holds(cond, state))) return false;
  return true;
}

/**
 * One tick. Conditions are evaluated against the world as it was at the START
 * of the tick, so two rules can never see each other's effects mid-tick. That
 * keeps "both branches ran" bugs impossible to write by accident, and makes the
 * if/else lesson honest: only one branch can change anything.
 */
export function tick(state: RWState, rules: RWRule[]): { state: RWState; fired: string[] } {
  const frozen = state;
  const next = cloneState(state);
  const fired: string[] = [];

  for (const rule of rules) {
    if (!ruleFires(rule, frozen)) continue;
    fired.push(rule.id);
    for (const effect of rule.then) {
      const bucket = next[effect.thing];
      if (!bucket) continue;
      if (effect.add !== undefined) {
        const current = Number(bucket[effect.prop] ?? 0);
        bucket[effect.prop] = (Number.isFinite(current) ? current : 0) + effect.add;
      } else if (effect.set !== undefined) {
        bucket[effect.prop] = effect.set;
      }
    }
  }

  return { state: next, fired };
}

export interface RWError {
  error: string;
}

/**
 * Validate a puzzle definition. Returns null when valid, or a short message.
 * Called when a puzzle is graded, so a bad seed surfaces as a failed check with
 * a readable reason rather than a crash.
 */
export function validatePuzzle(puzzle: unknown): string | null {
  if (!puzzle || typeof puzzle !== 'object') return 'Puzzle is not an object.';
  const p = puzzle as Partial<RWPuzzle>;
  if (!Array.isArray(p.things) || p.things.length === 0) return 'Puzzle has no things.';
  if (!Array.isArray(p.worlds) || p.worlds.length === 0) return 'Puzzle has no worlds.';
  if (!Array.isArray(p.palette) || p.palette.length === 0) return 'Puzzle has no rules.';

  const thingIds = new Set(p.things.map((t) => t.id));
  const ruleIds = new Set<string>();
  for (const rule of p.palette) {
    if (!rule || typeof rule.id !== 'string') return 'A rule is missing its id.';
    if (ruleIds.has(rule.id)) return `Duplicate rule id: ${rule.id}`;
    ruleIds.add(rule.id);
    if (!Array.isArray(rule.then) || rule.then.length === 0) {
      return `Rule ${rule.id} has no effects.`;
    }
    for (const cond of [...(rule.when ?? []), ...(rule.any ?? [])]) {
      if (!thingIds.has(cond.thing)) return `Rule ${rule.id} refers to unknown thing ${cond.thing}.`;
    }
    for (const effect of rule.then) {
      if (!thingIds.has(effect.thing)) return `Rule ${rule.id} affects unknown thing ${effect.thing}.`;
    }
  }

  for (const world of p.worlds) {
    for (const thingId of Object.keys(world.state ?? {})) {
      if (!thingIds.has(thingId)) return `World ${world.id} has unknown thing ${thingId}.`;
    }
    for (const cond of world.goalWhen ?? []) {
      if (!thingIds.has(cond.thing)) return `World ${world.id} goal refers to unknown thing ${cond.thing}.`;
    }
  }

  if (p.goalWhen) {
    for (const cond of p.goalWhen) {
      if (!thingIds.has(cond.thing)) return `Goal refers to unknown thing ${cond.thing}.`;
    }
  }

  return null;
}

/**
 * Run the learner's program (an ordered list of rule ids) over every fixture
 * world. Unknown/extra ids are ignored, duplicates are dropped, and the count is
 * capped so a hostile payload cannot spin the server.
 */
export function simulate(puzzle: RWPuzzle, ruleIds: string[], ticks?: number): RWResult | RWError {
  const invalid = validatePuzzle(puzzle);
  if (invalid) return { error: invalid };

  const seen = new Set<string>();
  const ordered: RWRule[] = [];
  for (const id of ruleIds) {
    if (seen.has(id) || ordered.length >= MAX_ACTIVE_RULES) continue;
    const rule = puzzle.palette.find((r) => r.id === id);
    if (!rule) continue;
    seen.add(id);
    ordered.push(rule);
  }

  const totalTicks = Math.max(1, Math.min(Number(ticks) || puzzle.ticks || 3, MAX_TICKS));

  const traces: RWTrace[] = puzzle.worlds.map((world) => {
    let state = cloneState(world.state);
    const trace: RWTick[] = [{ tick: 0, state: cloneState(state), fired: [] }];
    for (let t = 1; t <= totalTicks; t += 1) {
      const step = tick(state, ordered);
      state = step.state;
      trace.push({ tick: t, state: cloneState(state), fired: step.fired });
    }
    const goal = world.goalWhen ?? puzzle.goalWhen ?? [];
    const goalMet = goal.every((cond) => holds(cond, state));
    return { worldId: world.id, label: world.label, ticks: trace, goalMet };
  });

  return { ok: traces.every((t) => t.goalMet), traces };
}

/** Format a state value for display: numbers stay numbers, text is verbatim. */
export function formatValue(value: RWValue): string {
  if (typeof value === 'number') return String(value);
  return String(value);
}

/* ------------------------------------------------------------------ */
/* Choice puzzles — multiple choice, optionally around a code snippet  */
/* ------------------------------------------------------------------ */

export interface ChoiceOption {
  id: string;
  text: string;
  correct?: boolean;
}

export interface ChoicePuzzle {
  kind: 'choice';
  prompt: string;
  /** Optional snippet shown above the options (a sketch, steps, or real code). */
  code?: string;
  language?: 'javascript' | 'python' | 'text';
  options: ChoiceOption[];
  /** Shown after answering, right or wrong. */
  explain: string;
}

export type Puzzle = RWPuzzle | ChoicePuzzle;

export interface GradeResult {
  passed: boolean;
  detail: string;
}

/**
 * Grade a multiple-choice answer. Exactly one option may be marked correct; a
 * malformed puzzle fails closed with a readable message.
 */
export function gradeChoice(puzzle: ChoicePuzzle, choiceId: string): GradeResult {
  const correct = puzzle.options.filter((o) => o.correct);
  if (correct.length !== 1) {
    return { passed: false, detail: 'This challenge is misconfigured (needs exactly one correct option).' };
  }
  if (!choiceId) return { passed: false, detail: 'Pick an answer first.' };
  const chosen = puzzle.options.find((o) => o.id === choiceId);
  if (!chosen) return { passed: false, detail: 'That answer is not one of the options.' };
  return chosen.correct
    ? { passed: true, detail: 'That is it.' }
    : { passed: false, detail: 'Not this one. Read the question again and check each word.' };
}

/** Narrowing helper used by routes and the client. */
export function isChoicePuzzle(p: unknown): p is ChoicePuzzle {
  return Boolean(p) && typeof p === 'object' && (p as ChoicePuzzle).kind === 'choice';
}

export function isRuleWorldPuzzle(p: unknown): p is RWPuzzle {
  return Boolean(p) && typeof p === 'object' && (p as RWPuzzle).kind === 'ruleworld';
}
