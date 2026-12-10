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

export type Puzzle = RWPuzzle | ChoicePuzzle | TurtlePuzzle | BuilderPuzzle | SequencePuzzle | HtmlLabPuzzle;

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

/* ------------------------------------------------------------------ */
/* HTML box puzzles — drag elements into page boxes                    */
/* ------------------------------------------------------------------ */

/**
 * "HTML is boxes": the learner drops element chips into a tree of page boxes.
 * The submitted tree is plain data — tags, text, and children. Nothing here is
 * ever passed to a browser as markup without going through `renderHtmlLab`,
 * which escapes text and only emits allowlisted tags.
 */

export type HtmlLabTag =
  | 'body'
  | 'header'
  | 'main'
  | 'footer'
  | 'div'
  | 'section'
  | 'h1'
  | 'h2'
  | 'p'
  | 'button'
  | 'img'
  | 'ul'
  | 'li'
  | 'span'
  | 'strong'
  | 'em';

export const HTML_LAB_MAX_DEPTH = 6;
export const HTML_LAB_MAX_NODES = 40;
export const HTML_LAB_MAX_TEXT = 300;
export const HTML_LAB_MAX_ATTR_SRC = 4096;

export const HTML_LAB_BACKGROUNDS = ['sunshine', 'coral', 'mint', 'sky', 'grape', 'bubblegum'] as const;
export type HtmlLabBackground = (typeof HTML_LAB_BACKGROUNDS)[number];
export const HTML_LAB_SIZES = ['small', 'medium', 'large'] as const;
export type HtmlLabSize = (typeof HTML_LAB_SIZES)[number];

const INLINE_TAGS: HtmlLabTag[] = ['span', 'strong', 'em'];
const FLOW_TAGS: HtmlLabTag[] = ['div', 'section', 'h1', 'h2', 'p', 'button', 'img', 'ul'];

/** Which tags may appear inside which parent. Root submissions are children of `body`. */
export const HTML_LAB_ALLOWED_CHILDREN: Record<HtmlLabTag, HtmlLabTag[]> = {
  body: ['header', 'main', 'footer', 'div', 'section', 'h1', 'h2', 'p', 'button', 'img', 'ul'],
  header: FLOW_TAGS,
  main: FLOW_TAGS,
  footer: FLOW_TAGS,
  div: FLOW_TAGS,
  section: FLOW_TAGS,
  h1: INLINE_TAGS,
  h2: INLINE_TAGS,
  p: INLINE_TAGS,
  button: INLINE_TAGS,
  li: INLINE_TAGS,
  span: INLINE_TAGS,
  strong: INLINE_TAGS,
  em: INLINE_TAGS,
  ul: ['li'],
  img: [],
};

const HTML_LAB_TAGS = new Set<string>(Object.keys(HTML_LAB_ALLOWED_CHILDREN));
const HTML_LAB_CONTAINERS = new Set<string>(['header', 'main', 'footer', 'div', 'section', 'ul']);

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

export type HtmlLabTree = HtmlLabNode[];

export interface HtmlLabPaletteItem {
  id: string;
  tag: string;
  label: string;
  emoji: string;
  /** Default plain text placed in the node. For `img` this is the alt / emoji placeholder. */
  text?: string;
  /** Optional data-URI image. External URLs are always rejected. */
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
  | { type: 'contains'; tag: string; zoneId?: string; count?: number; id?: string; label?: string }
  | { type: 'childOf'; tag: string; parentTag: string; id?: string; label?: string }
  | { type: 'text'; tag: string; value: string; id?: string; label?: string }
  | { type: 'order'; zoneId: string; tags: string[]; id?: string; label?: string };

export interface HtmlLabStyleTarget {
  zoneId: string;
  background?: string;
  size?: string;
}

export interface HtmlLabStyles {
  enabled: boolean;
  zoneIds: string[];
  props: Array<'background' | 'size'>;
  /** What the finished look must match. Public: it is the goal, not a hidden answer. */
  target?: HtmlLabStyleTarget;
}

export interface HtmlLabPuzzle {
  kind: 'htmllab';
  intro: string;
  palette: HtmlLabPaletteItem[];
  zones: HtmlLabZone[];
  goal: { assertions: HtmlLabAssertion[] };
  styles?: HtmlLabStyles;
}

export interface HtmlLabGradeResult {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface HtmlLabGrade {
  passed: boolean;
  results: HtmlLabGradeResult[];
}

export function isHtmlLabPuzzle(p: unknown): p is HtmlLabPuzzle {
  return Boolean(p) && typeof p === 'object' && (p as HtmlLabPuzzle).kind === 'htmllab';
}

function isSafeImageSrc(src: string): boolean {
  return /^data:image\/(?:png|jpeg|gif|webp);base64,[A-Za-z0-9+/=\s]+$/i.test(src);
}

/** Validate a puzzle definition. Returns null when valid, else a short message. */
export function validateHtmlLabPuzzle(puzzle: HtmlLabPuzzle): string | null {
  if (!puzzle || typeof puzzle !== 'object') return 'HTML lab puzzle is not an object.';
  if (typeof puzzle.intro !== 'string') return 'HTML lab puzzle is missing its intro.';
  if (!Array.isArray(puzzle.palette) || puzzle.palette.length === 0) return 'HTML lab has no element chips.';
  if (!Array.isArray(puzzle.zones) || puzzle.zones.length === 0) return 'HTML lab has no page boxes.';
  if (!puzzle.goal || !Array.isArray(puzzle.goal.assertions) || puzzle.goal.assertions.length === 0) {
    return 'HTML lab has no goal checks.';
  }

  const paletteIds = new Set<string>();
  for (const item of puzzle.palette) {
    if (!item || typeof item.id !== 'string' || !item.id.trim()) return 'An element chip is missing its id.';
    if (paletteIds.has(item.id)) return `Duplicate element chip id: ${item.id}`;
    paletteIds.add(item.id);
    if (!HTML_LAB_TAGS.has(item.tag) || item.tag === 'body') return `Element chip ${item.id} has a tag we cannot place.`;
    if (item.src !== undefined && !isSafeImageSrc(item.src)) return `Element chip ${item.id} has an unsafe image address.`;
  }

  const zones = new Map<string, HtmlLabZone>();
  for (const zone of puzzle.zones) {
    if (!zone || typeof zone.id !== 'string' || !zone.id.trim()) return 'A page box is missing its id.';
    if (zones.has(zone.id)) return `Duplicate page box id: ${zone.id}`;
    zones.set(zone.id, zone);
    if (!HTML_LAB_TAGS.has(zone.tag)) return `Page box ${zone.id} has an unknown tag.`;
    if (!Array.isArray(zone.accepts) || zone.accepts.length === 0) return `Page box ${zone.id} accepts nothing.`;
    for (const tag of zone.accepts) {
      if (!HTML_LAB_TAGS.has(tag) || tag === 'body') return `Page box ${zone.id} accepts an unknown tag.`;
      if (!HTML_LAB_ALLOWED_CHILDREN[zone.tag as HtmlLabTag]?.includes(tag as HtmlLabTag)) {
        return `Page box ${zone.id} cannot accept a ${tag}.`;
      }
    }
    if (zone.max !== undefined && (!Number.isInteger(zone.max) || zone.max < 1)) {
      return `Page box ${zone.id} has an invalid limit.`;
    }
  }

  const roots = puzzle.zones.filter((z) => !z.parentZoneId);
  if (roots.length !== 1 || roots[0].tag !== 'body') return 'HTML lab needs exactly one root body box.';

  for (const zone of puzzle.zones) {
    let cursor: HtmlLabZone | undefined = zone;
    const seen = new Set<string>();
    let depth = 0;
    while (cursor?.parentZoneId) {
      if (seen.has(cursor.id)) return `Page box ${zone.id} is inside itself.`;
      seen.add(cursor.id);
      cursor = zones.get(cursor.parentZoneId);
      if (!cursor) return `Page box ${zone.id} points at a missing parent.`;
      depth += 1;
      if (depth > HTML_LAB_MAX_DEPTH) return `Page box ${zone.id} is nested too deeply.`;
    }
  }

  // A chip nobody accepts is unusable; a zone whose tag cannot sit in its parent
  // makes every submission invalid. Catch both at author time, not learner time.
  for (const item of puzzle.palette) {
    if (!puzzle.zones.some((zone) => zone.accepts.includes(item.tag))) {
      return `Element chip ${item.id} cannot go in any page box.`;
    }
  }
  for (const zone of puzzle.zones) {
    if (!zone.parentZoneId) continue;
    const parent = zones.get(zone.parentZoneId);
    if (!parent) return `Page box ${zone.id} points at a missing parent.`;
    if (!HTML_LAB_ALLOWED_CHILDREN[parent.tag as HtmlLabTag]?.includes(zone.tag as HtmlLabTag)) {
      return `Page box ${zone.id} cannot sit inside a ${parent.tag}.`;
    }
    if (!parent.accepts.includes(zone.tag)) {
      return `Page box ${zone.id} is missing from its parent's accepts list.`;
    }
  }

  for (const assertion of puzzle.goal.assertions) {
    if (!assertion || typeof assertion.type !== 'string') return 'A goal check is missing its type.';
    if (assertion.type === 'contains') {
      if (!HTML_LAB_TAGS.has(assertion.tag)) return 'A contains check names an unknown tag.';
      if (assertion.zoneId && !zones.has(assertion.zoneId)) return 'A contains check names a missing page box.';
      if (assertion.count !== undefined && (!Number.isInteger(assertion.count) || assertion.count < 1)) {
        return 'A contains check has an invalid count.';
      }
    } else if (assertion.type === 'childOf') {
      if (!HTML_LAB_TAGS.has(assertion.tag) || !HTML_LAB_TAGS.has(assertion.parentTag)) {
        return 'A childOf check names an unknown tag.';
      }
    } else if (assertion.type === 'text') {
      if (!HTML_LAB_TAGS.has(assertion.tag) || typeof assertion.value !== 'string') {
        return 'A text check is malformed.';
      }
    } else if (assertion.type === 'order') {
      if (!zones.has(assertion.zoneId)) return 'An order check names a missing page box.';
      if (!Array.isArray(assertion.tags) || assertion.tags.length === 0) return 'An order check has no tags.';
      for (const tag of assertion.tags) {
        if (!HTML_LAB_TAGS.has(tag)) return 'An order check names an unknown tag.';
      }
    } else {
      return 'A goal check has an unknown type.';
    }
  }

  if (puzzle.styles) {
    const styles = puzzle.styles;
    if (!Array.isArray(styles.zoneIds)) return 'The style lab has no boxes.';
    for (const zoneId of styles.zoneIds) {
      if (!zones.has(zoneId)) return 'The style lab names a missing page box.';
      if (zones.get(zoneId)?.tag === 'body') return 'The page body cannot be styled directly.';
    }
    if (!Array.isArray(styles.props)) return 'The style lab has no properties.';
    for (const prop of styles.props) {
      if (prop !== 'background' && prop !== 'size') return 'The style lab has an unknown property.';
    }
    if (styles.target) {
      if (!zones.has(styles.target.zoneId)) return 'The style target names a missing page box.';
      if (zones.get(styles.target.zoneId)?.tag === 'body') return 'The page body cannot be styled directly.';
      if (styles.target.background !== undefined && !HTML_LAB_BACKGROUNDS.includes(styles.target.background as HtmlLabBackground)) {
        return 'The style target has an unknown colour.';
      }
      if (styles.target.size !== undefined && !HTML_LAB_SIZES.includes(styles.target.size as HtmlLabSize)) {
        return 'The style target has an unknown size.';
      }
    }
  }

  return null;
}

/**
 * Validate a learner submission against the safe allowlist. Unknown attributes,
 * hostile tags, unsafe image addresses, over-deep trees and oversized trees are
 * rejected (the route turns this into a 400) rather than graded.
 */
export function validateHtmlLabTree(tree: unknown): string | null {
  if (!Array.isArray(tree)) return 'The page must be a list of boxes.';
  let count = 0;

  function walk(nodes: unknown[], parentTag: HtmlLabTag, depth: number): string | null {
    for (const raw of nodes) {
      if (depth > HTML_LAB_MAX_DEPTH) return 'That page is nested too deeply.';
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return 'A box is not an object.';
      const node = raw as Record<string, unknown>;
      for (const key of Object.keys(node)) {
        if (key !== 'id' && key !== 'tag' && key !== 'text' && key !== 'src' && key !== 'style' && key !== 'children') {
          return `A box has a field we do not allow: ${key}`;
        }
      }
      if (typeof node.tag !== 'string' || !HTML_LAB_TAGS.has(node.tag) || node.tag === 'body') {
        return 'A box uses a tag we do not allow.';
      }
      const tag = node.tag as HtmlLabTag;
      if (!HTML_LAB_ALLOWED_CHILDREN[parentTag].includes(tag)) {
        return `A ${tag} cannot go inside a ${parentTag}.`;
      }
      count += 1;
      if (count > HTML_LAB_MAX_NODES) return 'That page has too many boxes.';

      if (node.id !== undefined && (typeof node.id !== 'string' || node.id.length > 80)) {
        return 'A box has an invalid id.';
      }
      if (node.text !== undefined && (typeof node.text !== 'string' || node.text.length > HTML_LAB_MAX_TEXT)) {
        return 'A box has text that is too long.';
      }
      if (node.src !== undefined) {
        if (tag !== 'img') return 'Only a picture can have a source.';
        if (typeof node.src !== 'string' || node.src.length > HTML_LAB_MAX_ATTR_SRC || !isSafeImageSrc(node.src)) {
          return 'A picture has an unsafe source.';
        }
      }
      if (node.style !== undefined) {
        if (!node.style || typeof node.style !== 'object' || Array.isArray(node.style)) return 'A box has an invalid style.';
        const style = node.style as Record<string, unknown>;
        for (const key of Object.keys(style)) {
          if (key !== 'background' && key !== 'size') return 'A box has a style we do not allow.';
        }
        if (
          style.background !== undefined &&
          !HTML_LAB_BACKGROUNDS.includes(style.background as HtmlLabBackground)
        ) {
          return 'A box has an unknown colour.';
        }
        if (style.size !== undefined && !HTML_LAB_SIZES.includes(style.size as HtmlLabSize)) {
          return 'A box has an unknown size.';
        }
      }

      if (node.children !== undefined) {
        if (!Array.isArray(node.children)) return 'A box has invalid children.';
        if (tag === 'img' && node.children.length > 0) return 'A picture cannot hold boxes.';
        const invalid = walk(node.children, tag, depth + 1);
        if (invalid) return invalid;
      }
    }
    return null;
  }

  return walk(tree, 'body', 1);
}

/** The tag path from the root body to a zone, e.g. card -> ['body','main','div']. */
function zonePath(puzzle: HtmlLabPuzzle, zoneId: string): HtmlLabTag[] | null {
  const byId = new Map(puzzle.zones.map((z) => [z.id, z]));
  const path: HtmlLabTag[] = [];
  let cursor = byId.get(zoneId);
  const seen = new Set<string>();
  while (cursor) {
    if (seen.has(cursor.id)) return null;
    seen.add(cursor.id);
    path.unshift(cursor.tag as HtmlLabTag);
    cursor = cursor.parentZoneId ? byId.get(cursor.parentZoneId) : undefined;
  }
  return path.length > 0 ? path : null;
}

/** Zone container nodes at the end of the path (empty for the implicit body root). */
function zoneNodes(tree: HtmlLabTree, path: HtmlLabTag[]): HtmlLabNode[] | null {
  if (path.length === 1) return null;
  let children: HtmlLabNode[] = tree;
  for (let i = 1; i < path.length; i += 1) {
    const matches = children.filter((node) => node.tag === path[i]);
    if (matches.length === 0) return null;
    if (i === path.length - 1) return matches;
    children = matches.flatMap((node) => node.children ?? []);
  }
  return null;
}

/** Direct children of the zone container (the body root's children are the tree itself). */
function zoneChildren(tree: HtmlLabTree, path: HtmlLabTag[]): HtmlLabNode[] | null {
  if (path.length === 1) return tree;
  const containers = zoneNodes(tree, path);
  if (!containers) return null;
  return containers.flatMap((node) => node.children ?? []);
}

function normaliseText(value: string): string {
  return value.replace(/\s+/g, ' ').trim().toLowerCase();
}

function walkNodes(nodes: HtmlLabNode[], parent: string, visit: (node: HtmlLabNode, parentTag: string) => void): void {
  for (const node of nodes) {
    visit(node, parent);
    if (node.children) walkNodes(node.children, node.tag, visit);
  }
}

function defaultAssertionLabel(puzzle: HtmlLabPuzzle, assertion: HtmlLabAssertion): string {
  const zoneLabel = (zoneId?: string) => puzzle.zones.find((z) => z.id === zoneId)?.label ?? 'page';
  switch (assertion.type) {
    case 'contains':
      return `Has a ${assertion.tag} in the ${zoneLabel(assertion.zoneId)}`;
    case 'childOf':
      return `${assertion.tag} sits inside a ${assertion.parentTag}`;
    case 'text':
      return `The ${assertion.tag} says "${assertion.value}"`;
    case 'order':
      return `The ${zoneLabel(assertion.zoneId)} is in order`;
  }
}

/**
 * Grade a validated submission deterministically. Every assertion becomes one
 * result; the caller decides whether the whole set passed.
 */
export function gradeHtmlLab(puzzle: HtmlLabPuzzle, tree: HtmlLabTree): HtmlLabGrade {
  const results: HtmlLabGradeResult[] = [];

  for (let index = 0; index < puzzle.goal.assertions.length; index += 1) {
    const assertion = puzzle.goal.assertions[index];
    const id = assertion.id ?? `check-${index + 1}`;
    const label = assertion.label ?? defaultAssertionLabel(puzzle, assertion);

    if (assertion.type === 'contains') {
      const path = assertion.zoneId ? zonePath(puzzle, assertion.zoneId) : null;
      const scope = assertion.zoneId ? (path ? zoneChildren(tree, path) : null) : null;
      const nodes = scope ?? (assertion.zoneId ? [] : flatten(tree));
      const actual = nodes.filter((node) => node.tag === assertion.tag).length;
      const wanted = assertion.count;
      const passed = wanted === undefined ? actual >= 1 : actual === wanted;
      const detail =
        wanted === undefined
          ? passed
            ? `Found ${actual}.`
            : `No ${assertion.tag} there yet.`
          : passed
            ? `Found ${actual}.`
            : `Found ${actual}, needed ${wanted}.`;
      results.push({ id, label, passed, detail });
    } else if (assertion.type === 'childOf') {
      let passed = false;
      walkNodes(tree, 'body', (node, parentTag) => {
        if (node.tag === assertion.tag && parentTag === assertion.parentTag) passed = true;
      });
      results.push({
        id,
        label,
        passed,
        detail: passed ? 'Nested correctly.' : `A ${assertion.tag} needs to sit inside a ${assertion.parentTag}.`,
      });
    } else if (assertion.type === 'text') {
      let passed = false;
      walkNodes(tree, 'body', (node) => {
        if (node.tag === assertion.tag && typeof node.text === 'string' && normaliseText(node.text) === normaliseText(assertion.value)) {
          passed = true;
        }
      });
      results.push({
        id,
        label,
        passed,
        detail: passed ? 'The words match.' : `Add the words "${assertion.value}" to a ${assertion.tag}.`,
      });
    } else if (assertion.type === 'order') {
      const path = zonePath(puzzle, assertion.zoneId);
      const children = path ? zoneChildren(tree, path) : null;
      let cursor = 0;
      for (const child of children ?? []) {
        if (cursor < assertion.tags.length && child.tag === assertion.tags[cursor]) cursor += 1;
      }
      const passed = cursor === assertion.tags.length;
      results.push({
        id,
        label,
        passed,
        detail: passed ? 'In the right order.' : `Put the boxes in this order: ${assertion.tags.join(', ')}.`,
      });
    }
  }

  if (puzzle.styles?.target) {
    const target = puzzle.styles.target;
    const path = zonePath(puzzle, target.zoneId);
    const nodes = path ? zoneNodes(tree, path) : null;
    const matches = (node: HtmlLabNode) =>
      (target.background === undefined || node.style?.background === target.background) &&
      (target.size === undefined || node.style?.size === target.size);
    const passed = Boolean(nodes && nodes.some(matches));
    const missing: string[] = [];
    if (target.background !== undefined) missing.push(`a ${target.background} background`);
    if (target.size !== undefined) missing.push(`${target.size} text`);
    results.push({
      id: 'style',
      label: 'Match the look',
      passed,
      detail: passed ? 'That looks right.' : `Give the box ${missing.join(' and ')}.`,
    });
  }

  return { passed: results.length > 0 && results.every((result) => result.passed), results };
}

function flatten(nodes: HtmlLabNode[]): HtmlLabNode[] {
  const out: HtmlLabNode[] = [];
  walkNodes(nodes, 'body', (node) => out.push(node));
  return out;
}

const HTML_LAB_BACKGROUND_CSS: Record<HtmlLabBackground, string> = {
  sunshine: 'hsl(42 100% 62%)',
  coral: 'hsl(17 100% 64%)',
  mint: 'hsl(154 69% 55%)',
  sky: 'hsl(194 85% 62%)',
  grape: 'hsl(252 100% 68%)',
  bubblegum: 'hsl(332 100% 68%)',
};

const HTML_LAB_SIZE_CSS: Record<HtmlLabSize, string> = {
  small: '15px',
  medium: '20px',
  large: '28px',
};

const HTML_LAB_BASE_CSS = `*{box-sizing:border-box}
body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;margin:14px;color:#1f2937;line-height:1.45;background:#fff}
.kl-page{display:flex;flex-direction:column;gap:2px}
.kbox{border:2px dashed #94a3b8;border-radius:12px;padding:14px 10px 10px;margin:7px 0;position:relative;min-height:46px}
.kbox::before{content:attr(data-box);position:absolute;top:-9px;left:10px;background:#fff;padding:0 6px;font-size:10px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#64748b}
h1,h2,p{margin:.2rem 0}
button{min-height:38px;padding:.4rem .9rem;border-radius:10px;border:2px solid #334155;background:#f8fafc;font:inherit;font-weight:700}
ul{padding-left:1.4rem;margin:.2rem 0}
li{margin:.15rem 0}
.kimg{width:64px;height:64px;border-radius:10px;object-fit:contain}`;

function escapeText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function emojiPlaceholder(text: string | undefined): string {
  const safe = escapeText((text ?? '🖼️').slice(0, 8));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><text x="50%" y="54%" font-size="40" text-anchor="middle" dominant-baseline="middle">${safe}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function renderNode(node: HtmlLabNode): string {
  if (node.tag === 'img') {
    const alt = escapeText(node.text ?? 'Picture');
    const src = node.src && isSafeImageSrc(node.src) ? node.src : emojiPlaceholder(node.text);
    return `<img class="kimg" alt="${alt}" src="${src}">`;
  }

  const styleParts: string[] = [];
  if (
    node.style?.background &&
    Object.prototype.hasOwnProperty.call(HTML_LAB_BACKGROUND_CSS, node.style.background)
  ) {
    styleParts.push(`background:${HTML_LAB_BACKGROUND_CSS[node.style.background as HtmlLabBackground]}`);
  }
  if (node.style?.size && Object.prototype.hasOwnProperty.call(HTML_LAB_SIZE_CSS, node.style.size)) {
    styleParts.push(`font-size:${HTML_LAB_SIZE_CSS[node.style.size as HtmlLabSize]}`);
  }
  const style = styleParts.length > 0 ? ` style="${styleParts.join(';')}"` : '';
  const container = HTML_LAB_CONTAINERS.has(node.tag);
  const box = container ? ` class="kbox" data-box="${node.tag}"` : '';
  const inner = `${node.text ? escapeText(node.text) : ''}${(node.children ?? []).map(renderNode).join('')}`;
  return `<${node.tag}${box}${style}>${inner}</${node.tag}>`;
}

/** Sanitized body markup plus the fixed preview stylesheet. No user CSS, no external assets. */
export function renderHtmlLab(tree: HtmlLabTree): { html: string; css: string } {
  const html = `<div class="kl-page">${tree.map(renderNode).join('')}</div>`;
  return { html, css: HTML_LAB_BASE_CSS };
}

/** Pretty, read-only HTML for the Builder "peek at the tags" panel. */
export function renderHtmlLabPeek(tree: HtmlLabTree): string {
  function render(nodes: HtmlLabNode[], depth: number): string {
    const pad = '  '.repeat(depth);
    return nodes
      .map((node) => {
        if (node.tag === 'img') {
          return `${pad}<img alt="${escapeText(node.text ?? 'Picture')}">`;
        }
        const children = node.children ?? [];
        const text = node.text ? escapeText(node.text) : '';
        if (children.length === 0) return `${pad}<${node.tag}>${text}</${node.tag}>`;
        const body = `${text ? `${pad}  ${text}\n` : ''}${render(children, depth + 1)}`;
        return `${pad}<${node.tag}>\n${body}\n${pad}</${node.tag}>`;
      })
      .join('\n');
  }
  return `<body>\n${render(tree, 1)}\n</body>`;
}
