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

export type Puzzle = RWPuzzle | ChoicePuzzle | TurtlePuzzle | BuilderPuzzle | SequencePuzzle;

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

/* ------------------------------------------------------------------ */
/* Turtle puzzles — Logo-style commands on an integer grid             */
/* ------------------------------------------------------------------ */

export type TurtleHeading = 'N' | 'E' | 'S' | 'W';

export interface Cell {
  x: number;
  y: number;
}

export type TurtleCommand =
  | { op: 'forward'; steps: number }
  | { op: 'turn'; dir: 'left' | 'right' }
  | { op: 'repeat'; times: number; body: TurtleCommand[] };

export type TurtleGoal =
  | { type: 'reach'; x: number; y: number }
  | { type: 'trail'; cells: Cell[] };

export interface TurtlePuzzle {
  kind: 'turtle';
  /** One short line shown above the grid. */
  intro: string;
  grid: { w: number; h: number };
  start: { x: number; y: number; heading: TurtleHeading };
  goal: TurtleGoal;
  walls?: Cell[];
  allowed: Array<'forward' | 'turn' | 'repeat'>;
  maxSteps?: number;
}

export interface TurtleFrame {
  x: number;
  y: number;
  heading: TurtleHeading;
}

export interface TurtleViolation {
  type: 'wall' | 'oob' | 'step-limit';
  x: number;
  y: number;
}

export interface TurtleResult {
  ok: boolean;
  trace: TurtleFrame[];
  end: TurtleFrame;
  violation: TurtleViolation | null;
  goalMet: boolean;
  steps: number;
  error?: string;
}

/** How many forward cells one run may walk before it is stopped. */
export const MAX_TURTLE_STEPS = 400;
const MAX_REPEAT_DEPTH = 8;
const MAX_COMMANDS = 500;

const HEADINGS: TurtleHeading[] = ['N', 'E', 'S', 'W'];

function turnHeading(heading: TurtleHeading, dir: 'left' | 'right'): TurtleHeading {
  const i = HEADINGS.indexOf(heading);
  return HEADINGS[(i + (dir === 'right' ? 1 : 3)) % 4];
}

function headingDelta(heading: TurtleHeading): { dx: number; dy: number } {
  switch (heading) {
    case 'N':
      return { dx: 0, dy: -1 };
    case 'S':
      return { dx: 0, dy: 1 };
    case 'E':
      return { dx: 1, dy: 0 };
    case 'W':
      return { dx: -1, dy: 0 };
  }
}

function cellKey(x: number, y: number): string {
  return `${x},${y}`;
}

/** Validate a puzzle definition. Returns null when valid, else a message. */
export function validateTurtlePuzzle(puzzle: TurtlePuzzle): string | null {
  if (!puzzle.grid || !Number.isInteger(puzzle.grid.w) || !Number.isInteger(puzzle.grid.h)) {
    return 'Turtle puzzle needs an integer grid.';
  }
  if (puzzle.grid.w < 1 || puzzle.grid.h < 1) return 'The turtle grid is too small.';
  const { x, y } = puzzle.start;
  if (x < 0 || y < 0 || x >= puzzle.grid.w || y >= puzzle.grid.h) {
    return 'The turtle starts outside the grid.';
  }
  if (!puzzle.goal) return 'Turtle puzzle is missing its goal.';
  if (puzzle.goal.type === 'reach') {
    const g = puzzle.goal;
    if (g.x < 0 || g.y < 0 || g.x >= puzzle.grid.w || g.y >= puzzle.grid.h) {
      return 'The star is outside the grid.';
    }
  }
  return null;
}

/** Count primitive commands without executing, to reject hostile payloads. */
function countCommands(commands: unknown, depth = 0): number {
  if (!Array.isArray(commands)) return 0;
  if (depth > MAX_REPEAT_DEPTH) return MAX_COMMANDS + 1;
  let total = 0;
  for (const command of commands) {
    total += 1;
    if (total > MAX_COMMANDS) return total;
    if (command && typeof command === 'object' && (command as TurtleCommand).op === 'repeat') {
      total += countCommands((command as { body?: unknown }).body, depth + 1);
      if (total > MAX_COMMANDS) return total;
    }
  }
  return total;
}

/**
 * Run a turtle program. Wall / out-of-bounds contact stops the turtle and is
 * reported as a violation (the goal cannot be met on a broken path). `repeat`
 * bodies are executed recursively; nesting and total steps are capped.
 */
export function runTurtle(puzzle: TurtlePuzzle, commands: TurtleCommand[]): TurtleResult {
  const start: TurtleFrame = { x: puzzle.start.x, y: puzzle.start.y, heading: puzzle.start.heading };
  const invalidPuzzle = validateTurtlePuzzle(puzzle);
  if (invalidPuzzle) {
    return { ok: false, trace: [start], end: start, violation: null, goalMet: false, steps: 0, error: invalidPuzzle };
  }

  if (!Array.isArray(commands)) {
    return { ok: false, trace: [start], end: start, violation: null, goalMet: false, steps: 0, error: 'Commands must be a list.' };
  }
  if (countCommands(commands) > MAX_COMMANDS) {
    return { ok: false, trace: [start], end: start, violation: null, goalMet: false, steps: 0, error: 'That program is too long.' };
  }

  const allowed = new Set(puzzle.allowed);
  const wallSet = new Set((puzzle.walls ?? []).map((c) => cellKey(c.x, c.y)));
  const maxSteps = Math.max(1, Math.min(puzzle.maxSteps ?? MAX_TURTLE_STEPS, MAX_TURTLE_STEPS));
  const trace: TurtleFrame[] = [{ ...start }];
  let frame = { ...start };
  let violation: TurtleViolation | null = null;
  let steps = 0;

  function execute(list: TurtleCommand[], depth: number): void {
    if (violation) return;
    if (depth > MAX_REPEAT_DEPTH) {
      violation = { type: 'step-limit', x: frame.x, y: frame.y };
      return;
    }
    for (const command of list) {
      if (violation || !command || typeof command !== 'object') continue;
      if (command.op === 'forward') {
        if (!allowed.has('forward')) {
          violation = { type: 'step-limit', x: frame.x, y: frame.y };
          return;
        }
        const raw = Number(command.steps);
        const count = Number.isFinite(raw) ? Math.floor(raw) : 1;
        if (count < 0) continue;
        const delta = headingDelta(frame.heading);
        for (let i = 0; i < count; i += 1) {
          const nx = frame.x + delta.dx;
          const ny = frame.y + delta.dy;
          if (nx < 0 || ny < 0 || nx >= puzzle.grid.w || ny >= puzzle.grid.h) {
            violation = { type: 'oob', x: nx, y: ny };
            return;
          }
          if (wallSet.has(cellKey(nx, ny))) {
            violation = { type: 'wall', x: nx, y: ny };
            return;
          }
          frame = { x: nx, y: ny, heading: frame.heading };
          steps += 1;
          trace.push({ ...frame });
          if (steps > maxSteps) {
            violation = { type: 'step-limit', x: nx, y: ny };
            return;
          }
        }
      } else if (command.op === 'turn') {
        if (!allowed.has('turn')) {
          violation = { type: 'step-limit', x: frame.x, y: frame.y };
          return;
        }
        const dir = command.dir === 'left' ? 'left' : 'right';
        frame = { x: frame.x, y: frame.y, heading: turnHeading(frame.heading, dir) };
        trace.push({ ...frame });
      } else if (command.op === 'repeat') {
        if (!allowed.has('repeat')) {
          violation = { type: 'step-limit', x: frame.x, y: frame.y };
          return;
        }
        const times = Math.max(0, Math.min(Math.floor(Number(command.times) || 0), 50));
        const body = Array.isArray(command.body) ? command.body : [];
        for (let i = 0; i < times; i += 1) {
          execute(body, depth + 1);
          if (violation) return;
        }
      }
    }
  }

  execute(commands, 0);

  const visited = new Set(trace.map((f) => cellKey(f.x, f.y)));
  let goalMet = false;
  if (!violation) {
    if (puzzle.goal.type === 'reach') {
      goalMet = frame.x === puzzle.goal.x && frame.y === puzzle.goal.y;
    } else {
      const wanted = new Set(puzzle.goal.cells.map((c) => cellKey(c.x, c.y)));
      goalMet = wanted.size > 0 && visited.size === wanted.size && [...wanted].every((k) => visited.has(k));
    }
  }

  return { ok: goalMet && !violation, trace, end: { ...frame }, violation, goalMet, steps };
}

export function isTurtlePuzzle(p: unknown): p is TurtlePuzzle {
  return Boolean(p) && typeof p === 'object' && (p as TurtlePuzzle).kind === 'turtle';
}

/* ------------------------------------------------------------------ */
/* Builder puzzles — drag objects, compose WHEN … THEN …               */
/* ------------------------------------------------------------------ */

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

/** A condition chip: `subject` is in room `target` (or is NOT, when verb is 'isNot'). */
export interface BuilderAtom {
  id: string;
  label: string;
  subject: string;
  verb: 'in' | 'is' | 'isNot';
  target: string;
}

/** An outcome chip: move `subject` to room `target`, or join `target` (an object). */
export interface BuilderAction {
  id: string;
  label: string;
  verb: 'move' | 'join' | 'go';
  subject: string;
  target: string;
}

export interface BuilderCheck {
  objectId: string;
  roomId: string;
}

export interface BuilderPuzzle {
  kind: 'builder';
  intro: string;
  scene: { rooms: BuilderRoom[]; objects: BuilderObject[] };
  atoms: BuilderAtom[];
  actions: BuilderAction[];
  goal: { description: string; checks: BuilderCheck[] };
  joiner: 'and' | 'or' | 'both';
  maxRules?: number;
}

export type BuilderPlacement = Record<string, string>;

export interface BuilderRule {
  atoms: string[];
  joiner?: 'and' | 'or';
  action?: string;
}

export interface BuilderResult {
  ok: boolean;
  /** objectId -> roomId after the learner's placement and (if it fired) action. */
  rooms: BuilderPlacement;
  whenHolds: boolean;
  goalMet: boolean;
  actionApplied: string | null;
  detail: string;
  error?: string;
}

function atomHolds(atom: BuilderAtom, rooms: BuilderPlacement): boolean {
  const actual = rooms[atom.subject];
  if (actual === undefined) return false;
  if (atom.verb === 'isNot') return actual !== atom.target;
  return actual === atom.target;
}

export function validateBuilderPuzzle(puzzle: BuilderPuzzle): string | null {
  if (!puzzle.scene || !Array.isArray(puzzle.scene.rooms) || puzzle.scene.rooms.length === 0) {
    return 'Builder puzzle has no rooms.';
  }
  if (!Array.isArray(puzzle.scene.objects) || puzzle.scene.objects.length === 0) {
    return 'Builder puzzle has no objects.';
  }
  const roomIds = new Set(puzzle.scene.rooms.map((r) => r.id));
  const objectIds = new Set(puzzle.scene.objects.map((o) => o.id));
  for (const object of puzzle.scene.objects) {
    if (!roomIds.has(object.room)) return `Object ${object.id} starts in an unknown room.`;
  }
  if (!Array.isArray(puzzle.atoms) || puzzle.atoms.length === 0) return 'Builder puzzle has no condition chips.';
  if (!Array.isArray(puzzle.actions) || puzzle.actions.length === 0) return 'Builder puzzle has no action chips.';
  for (const atom of puzzle.atoms) {
    if (!objectIds.has(atom.subject)) return `Condition ${atom.id} refers to unknown object.`;
    if (atom.verb !== 'isNot' && !roomIds.has(atom.target)) {
      return `Condition ${atom.id} refers to unknown room.`;
    }
  }
  for (const action of puzzle.actions) {
    if (!objectIds.has(action.subject)) return `Action ${action.id} refers to unknown object.`;
    if (!roomIds.has(action.target) && !objectIds.has(action.target)) {
      return `Action ${action.id} refers to unknown target.`;
    }
  }
  if (!puzzle.goal || !Array.isArray(puzzle.goal.checks) || puzzle.goal.checks.length === 0) {
    return 'Builder puzzle has no goal checks.';
  }
  for (const check of puzzle.goal.checks) {
    if (!objectIds.has(check.objectId)) return 'Goal refers to an unknown object.';
    if (!roomIds.has(check.roomId)) return 'Goal refers to an unknown room.';
  }
  return null;
}

/**
 * Deterministically evaluate a builder submission: lay out the learner's
 * placement, test the composed WHEN, apply the chosen action, then check the
 * goal. No code is evaluated — every atom and action is data.
 */
export function simulateBuilder(
  puzzle: BuilderPuzzle,
  submission: { objects?: BuilderPlacement; rule?: BuilderRule },
): BuilderResult {
  const invalid = validateBuilderPuzzle(puzzle);
  if (invalid) {
    return { ok: false, rooms: {}, whenHolds: false, goalMet: false, actionApplied: null, detail: invalid, error: invalid };
  }

  const roomIds = new Set(puzzle.scene.rooms.map((r) => r.id));
  const rooms: BuilderPlacement = {};
  for (const object of puzzle.scene.objects) rooms[object.id] = object.room;
  for (const [objectId, roomId] of Object.entries(submission.objects ?? {})) {
    if (rooms[objectId] !== undefined && roomIds.has(roomId)) rooms[objectId] = roomId;
  }

  const rule = submission.rule ?? { atoms: [] };
  const atomIds = Array.isArray(rule.atoms) ? rule.atoms : [];
  const atoms = atomIds
    .map((id) => puzzle.atoms.find((a) => a.id === id))
    .filter((a): a is BuilderAtom => Boolean(a));

  if (atoms.length === 0) {
    return { ok: false, rooms, whenHolds: false, goalMet: false, actionApplied: null, detail: 'Add at least one WHEN chip.' };
  }

  const joiner = puzzle.joiner === 'both' ? (rule.joiner === 'or' ? 'or' : 'and') : puzzle.joiner;
  const truths = atoms.map((atom) => atomHolds(atom, rooms));
  const whenHolds = joiner === 'or' ? truths.some(Boolean) : truths.every(Boolean);

  const action = puzzle.actions.find((a) => a.id === rule.action);
  let actionApplied: string | null = null;
  if (whenHolds && action) {
    const targetIsRoom = roomIds.has(action.target);
    if (targetIsRoom || action.verb === 'move') {
      if (targetIsRoom) rooms[action.subject] = action.target;
    } else if (rooms[action.target] !== undefined) {
      rooms[action.subject] = rooms[action.target];
    }
    actionApplied = action.id;
  }

  const goalMet = puzzle.goal.checks.every((check) => rooms[check.objectId] === check.roomId);

  let detail: string;
  if (!whenHolds) {
    detail = joiner === 'or' ? 'None of your WHEN chips is true in this scene.' : 'Not every WHEN chip is true in this scene.';
  } else if (!action) {
    detail = 'Choose a THEN action.';
  } else if (!goalMet) {
    detail = 'The rule ran, but the goal is not met yet.';
  } else {
    detail = 'The rule fired and the goal is met.';
  }

  return { ok: whenHolds && Boolean(action) && goalMet, rooms, whenHolds, goalMet, actionApplied, detail };
}

export function isBuilderPuzzle(p: unknown): p is BuilderPuzzle {
  return Boolean(p) && typeof p === 'object' && (p as BuilderPuzzle).kind === 'builder';
}

/* ------------------------------------------------------------------ */
/* Sequence puzzles — put the steps in order                           */
/* ------------------------------------------------------------------ */

export interface SequenceItem {
  id: string;
  label: string;
  emoji: string;
}

export interface SequencePuzzle {
  kind: 'sequence';
  prompt: string;
  items: SequenceItem[];
  /** Answer key. Stripped from every public payload. */
  correctOrder: string[];
}

export interface SequenceGrade {
  passed: boolean;
  correctPositions: number;
  prefix: number;
  total: number;
  detail: string;
}

export function gradeSequence(puzzle: SequencePuzzle, order: string[]): SequenceGrade {
  const expected = Array.isArray(puzzle.correctOrder) ? puzzle.correctOrder : [];
  const known = new Set(puzzle.items.map((item) => item.id));
  const submitted = (Array.isArray(order) ? order : []).filter((id) => known.has(id));

  if (expected.length === 0) {
    return { passed: false, correctPositions: 0, prefix: 0, total: 0, detail: 'This puzzle is misconfigured.' };
  }

  const exact = submitted.length === expected.length && submitted.every((id, i) => id === expected[i]);
  let correctPositions = 0;
  let prefix = 0;
  let prefixOpen = true;
  for (let i = 0; i < expected.length; i += 1) {
    const matches = submitted[i] === expected[i];
    if (matches) {
      correctPositions += 1;
      if (prefixOpen) prefix += 1;
    } else {
      prefixOpen = false;
    }
  }

  let detail: string;
  if (exact) {
    detail = 'Perfect order!';
  } else if (prefix > 0) {
    detail = `The first ${prefix} ${prefix === 1 ? 'step is' : 'steps are'} right. Keep going.`;
  } else if (correctPositions > 0) {
    detail = `${correctPositions} of ${expected.length} steps are in the right place.`;
  } else {
    detail = 'Not the right order yet. Think about what must happen first.';
  }

  return { passed: exact, correctPositions, prefix, total: expected.length, detail };
}

export function isSequencePuzzle(p: unknown): p is SequencePuzzle {
  return Boolean(p) && typeof p === 'object' && (p as SequencePuzzle).kind === 'sequence';
}
