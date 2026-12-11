/**
 * Stage 0 — Before Code.
 *
 * Four unplugged lessons and twelve no-typing challenges that come BEFORE the
 * Stage 1 logic track. Everything here is tap, drag, or pick: a child who cannot
 * type yet can still write a rule, drive a turtle, and put steps in order.
 *
 * Ord values here start at 1; `curriculum.ts` shifts the old Stage 1/2 modules
 * up so these sit first. `contentMd` is a template literal: no backticks and no
 * dollar-brace interpolation inside it.
 */

import type { LessonSeed, ChallengeSeed } from './curriculum';
import type { Cell } from '../lib/ruleworld';

const noFiles = { html: '', css: '', js: '' };

function unplugged(title: string) {
  return { title, files: noFiles };
}

function cells(xs: Array<[number, number]>): Cell[] {
  return xs.map(([x, y]) => ({ x, y }));
}

/** Perimeter of a square starting at (0,0), used by the draw-a-square puzzle. */
function squareTrail(size: number): Cell[] {
  const out: Cell[] = [];
  for (let x = 0; x <= size; x += 1) out.push({ x, y: 0 });
  for (let y = 1; y <= size; y += 1) out.push({ x: size, y });
  for (let x = size - 1; x >= 0; x -= 1) out.push({ x, y: size });
  for (let y = size - 1; y >= 1; y -= 1) out.push({ x: 0, y });
  return out;
}

/* ------------------------------------------------------------------ */
/* Lessons                                                             */
/* ------------------------------------------------------------------ */

const lessonRulesAroundYou: LessonSeed = {
  id: 'lsn_rules_around_you',
  slug: 'rules-around-you',
  title: 'Rules All Around You',
  summary: 'AND, OR and NOT are three small words that decide when a rule runs.',
  tier: 'both',
  ord: 1,
  kind: 'unplugged',
  contentMd: `# Rules All Around You

Rules are everywhere. "If the door is open, the cat goes outside." "If it is
raining, take an umbrella." A rule has two halves: a **WHEN** and a **THEN**.

Sometimes one condition is not enough. That is where three tiny words help.

## AND

**AND** means both things must be true.

    WHEN the cat is in the house AND the mouse is in the house
    THEN the mouse eats the cheese

The mouse only eats if *both* the cat and the mouse are in the house. If one is
still in the garden, nothing happens.

## OR

**OR** means at least one thing must be true.

    WHEN the cat is in the garden OR the dog is in the garden
    THEN everyone plays with the ball

The rule runs if the cat is out, or the dog is out, or both. Only one needs to be
true. This is not a choice between two things. It is a door that opens from
either side.

## NOT

**NOT** flips a condition over.

    WHEN it is NOT raining
    THEN the cat goes outside

If it is sunny, "it is not raining" is true. If it is raining, it is false.
NOT turns true into false and false into true.

## Try it

The three challenges next to this lesson ask you to build one rule each: an AND
rule, an OR rule, and a NOT rule. You never type. You drag chips and tap them
into a sentence.

Try **The Cat, the Mouse and the Cheese**, **Cat, Dog, or Both**, and **If It Is Not Raining** in Play, then build your own rules in **Rule Playground**.

## Remember

- **AND** — everything must be true.
- **OR** — at least one must be true.
- **NOT** — true becomes false, false becomes true.
`,
  diagram: {
    title: 'Three joining words',
    nodes: [
      { id: 'and', label: 'AND — both true' },
      { id: 'or', label: 'OR — at least one true' },
      { id: 'not', label: 'NOT — flip it' },
      { id: 'rule', label: 'WHEN … THEN …' },
    ],
    edges: [
      { from: 'and', to: 'rule', label: 'joins two conditions' },
      { from: 'or', to: 'rule', label: 'joins two conditions' },
      { from: 'not', to: 'rule', label: 'flips one condition' },
    ],
  },
  videoUrl: null,
  videoPath: null,
  starter: unplugged('No editor needed — this one is unplugged'),
};

const lessonTurtleFirstSteps: LessonSeed = {
  id: 'lsn_turtle_first_steps',
  slug: 'turtle-first-steps',
  title: 'Turtle First Steps',
  summary: 'Give the turtle a few commands and watch it move around the grid.',
  tier: 'both',
  ord: 2,
  kind: 'unplugged',
  contentMd: `# Turtle First Steps

A turtle lives on a grid of squares. It always faces one way: north, east, south,
or west. You tell it what to do with command blocks.

## Two commands

- **Forward** — move one square the way the turtle is facing. Forward 5 moves
  five squares.
- **Turn** — spin a quarter turn left or right. The turtle stays on the same
  square but faces a new way.

That is enough to go almost anywhere.

## A program is a list

A program is just a list of commands, read from top to bottom.

    Forward 3
    Turn left
    Forward 2

The turtle moves forward three squares, turns left, then moves forward two.

## Watch the walls

The grid has edges. If the turtle walks off the edge, it stops. If you put a wall
in the way, it bumps into it. A good path stays inside the grid and goes around
the walls.

## Try it

Open the turtle challenges. Tap the big command blocks to add them, then press
Run to see the turtle move. You can always tap Clear and start again.

Try **Reach the Star**, **Walk Around the Wall**, and **Collect Two Apples** in Play, then build your own in **Turtle Studio**.

## Remember

- **Forward** moves the way the turtle faces.
- **Turn** changes the way it faces.
- A program runs one command at a time, top to bottom.
`,
  diagram: {
    title: 'One step at a time',
    nodes: [
      { id: 'f', label: 'Forward' },
      { id: 'l', label: 'Turn left' },
      { id: 'r', label: 'Turn right' },
      { id: 'goal', label: 'Reach the star' },
    ],
    edges: [
      { from: 'f', to: 'goal', label: 'moves' },
      { from: 'l', to: 'f', label: 'turns first' },
      { from: 'r', to: 'f', label: 'turns first' },
    ],
  },
  videoUrl: null,
  videoPath: null,
  starter: unplugged('No editor needed — this one is unplugged'),
};

const lessonTurtleRepeat: LessonSeed = {
  id: 'lsn_turtle_repeat',
  slug: 'turtle-repeat',
  title: 'Say It Once, Do It Many Times',
  summary: 'Repeat a block of commands to draw shapes with the turtle.',
  tier: 'both',
  ord: 3,
  kind: 'unplugged',
  contentMd: `# Say It Once, Do It Many Times

What if you need to do the same thing four times? You could write it four times.
Or you could use **Repeat**.

## A repeat block

A repeat block holds a small program and runs it again and again.

    Repeat 4 times:
        Forward 5
        Turn right

The turtle does Forward 5 and Turn right. Then it does them again. And again.
After four times it has walked a square.

## Why it matters

A square has four equal sides and four corners. That is exactly four repeats of
"go forward, turn right".

    Repeat 4 times: forward, turn right

If you want a bigger square, change the forward number. The shape stays a square
because the corner turn is always the same.

## Count carefully

Repeat 4 means four times, not five. Count on your fingers: one, two, three,
four. On the fourth turn the turtle is back where it started.

## Try it

The Repeat challenges ask you to draw a square and a staircase. Put the forward
and turn blocks *inside* the repeat block. Press Run to watch.

Try **Draw a Square** and **Draw a Staircase** in Play, then build your own in **Turtle Studio**.

## Remember

- **Repeat** runs its block many times.
- The whole block repeats as one unit.
- A square is four repeats of "forward, turn right".
`,
  diagram: {
    title: 'One block, many times',
    nodes: [
      { id: 'rep', label: 'Repeat 4 ×' },
      { id: 'body', label: 'Forward + Turn' },
      { id: 'square', label: 'A square' },
    ],
    edges: [
      { from: 'rep', to: 'body', label: 'runs it' },
      { from: 'body', to: 'square', label: 'draws' },
    ],
  },
  videoUrl: null,
  videoPath: null,
  starter: unplugged('No editor needed — this one is unplugged'),
};

const lessonOrderMatters: LessonSeed = {
  id: 'lsn_order_matters',
  slug: 'order-matters',
  title: 'Order Matters',
  summary: 'The same steps in a different order make a different result.',
  tier: 'both',
  ord: 4,
  kind: 'unplugged',
  contentMd: `# Order Matters

A list of steps is called a **sequence**. The order of the steps changes what
happens.

## First, next, last

Think about making a sandwich:

1. Get two slices of bread.
2. Spread the butter.
3. Add the filling.

If you add the filling first, there is nothing to put it on. The steps are all
correct, but the order is wrong.

## Some steps must wait

- You cannot brush your teeth before you wake up.
- You cannot put on your shoes before your socks.
- You cannot take a bow before the dance.

A step can be right and still be in the wrong place.

## Watch for the tricky one

Some steps look like they should go first but belong at the end. A dance might
start with a clap and end with a bow. If you put the bow first, the dance is
upside down.

## Try it

The Order challenges give you a jumble of steps. Drag them, or use the up and
down buttons, to put them in the right order. Then press Check.

Try **The Morning Routine**, **Make a Sandwich**, and **The Dance** in Play, then build your own in **Step Sequencer**.

## Remember

- A **sequence** is steps in order.
- The same steps in a new order can give a new result.
- Some steps must come first, and some must come last.
`,
  diagram: {
    title: 'Steps in a line',
    nodes: [
      { id: 's1', label: 'Step 1' },
      { id: 's2', label: 'Step 2' },
      { id: 's3', label: 'Step 3' },
    ],
    edges: [
      { from: 's1', to: 's2', label: 'then' },
      { from: 's2', to: 's3', label: 'then' },
    ],
  },
  videoUrl: null,
  videoPath: null,
  starter: unplugged('No editor needed — this one is unplugged'),
};

/* ------------------------------------------------------------------ */
/* Builder challenges — AND, OR, NOT                                   */
/* ------------------------------------------------------------------ */

const challengeRuleAnd: ChallengeSeed = {
  id: 'chl_rule_cat_and_mouse',
  slug: 'rule-cat-and-mouse',
  title: 'The Cat, the Mouse and the Cheese',
  summary: 'Use AND: get the mouse into the house so it can eat the cheese.',
  tier: 'both',
  ord: 1,
  kind: 'builder',
  instructionsMd: `The cat is in the house. The mouse is in the garden. The cheese is in the house.

1. Drag the mouse into the house (or tap the mouse, then tap the house).
2. Build one rule: WHEN the cat is in the house **AND** the mouse is in the house THEN the mouse eats the cheese.
3. Press Run, then Check.

Both parts of the WHEN must be true. That is what **AND** means.`,
  starterFiles: noFiles,
  hints: [
    'Drag the mouse chip from the garden into the house.',
    'Add both WHEN chips: "the cat is in the house" and "the mouse is in the house".',
    'Pick the action "the mouse eats the cheese".',
  ],
  checks: [],
  puzzle: {
    kind: 'builder',
    intro: 'Put the mouse and the cat in the house, then build a rule with AND.',
    scene: {
      rooms: [
        { id: 'house', label: 'House', emoji: '🏠' },
        { id: 'garden', label: 'Garden', emoji: '🌳' },
      ],
      objects: [
        { id: 'cat', label: 'Cat', emoji: '🐱', room: 'house' },
        { id: 'mouse', label: 'Mouse', emoji: '🐭', room: 'garden' },
        { id: 'cheese', label: 'Cheese', emoji: '🧀', room: 'house' },
      ],
    },
    atoms: [
      { id: 'a_cat_house', label: 'the cat is in the house', subject: 'cat', verb: 'in', target: 'house' },
      { id: 'a_mouse_house', label: 'the mouse is in the house', subject: 'mouse', verb: 'in', target: 'house' },
      { id: 'a_mouse_garden', label: 'the mouse is in the garden', subject: 'mouse', verb: 'in', target: 'garden' },
    ],
    actions: [
      { id: 'act_eat', label: 'the mouse eats the cheese', verb: 'join', subject: 'mouse', target: 'cheese' },
      { id: 'act_run', label: 'the mouse runs to the garden', verb: 'move', subject: 'mouse', target: 'garden' },
    ],
    goal: {
      description: 'The mouse is in the house with the cheese.',
      checks: [{ objectId: 'mouse', roomId: 'house' }],
    },
    joiner: 'and',
    maxRules: 1,
  },
};

const challengeRuleOr: ChallengeSeed = {
  id: 'chl_rule_sun_or_lamp',
  slug: 'rule-sun-or-lamp',
  title: 'Cat, Dog, or Both',
  summary: 'Use OR: either the cat or the dog in the garden is enough.',
  tier: 'both',
  ord: 2,
  kind: 'builder',
  instructionsMd: `The ball is in the garden. The cat and the dog are both in the house.

Build a rule with **OR**:

WHEN the cat is in the garden **OR** the dog is in the garden THEN the cat plays with the ball.

**OR** means at least one part must be true. Either animal in the garden is
enough. Then the cat joins the ball and the goal is met.`,
  starterFiles: noFiles,
  hints: [
    'With OR, you only need one WHEN chip to be true.',
    'Drag the cat into the garden, or drag the dog into the garden.',
    'Pick the action "the cat plays with the ball".',
  ],
  checks: [],
  puzzle: {
    kind: 'builder',
    intro: 'Use OR. One animal in the garden is enough to let the cat play.',
    scene: {
      rooms: [
        { id: 'house', label: 'House', emoji: '🏠' },
        { id: 'garden', label: 'Garden', emoji: '🌳' },
      ],
      objects: [
        { id: 'cat', label: 'Cat', emoji: '🐱', room: 'house' },
        { id: 'dog', label: 'Dog', emoji: '🐶', room: 'house' },
        { id: 'ball', label: 'Ball', emoji: '⚽', room: 'garden' },
      ],
    },
    atoms: [
      { id: 'a_cat_garden', label: 'the cat is in the garden', subject: 'cat', verb: 'in', target: 'garden' },
      { id: 'a_dog_garden', label: 'the dog is in the garden', subject: 'dog', verb: 'in', target: 'garden' },
      { id: 'a_cat_house', label: 'the cat is in the house', subject: 'cat', verb: 'in', target: 'house' },
    ],
    actions: [
      { id: 'act_cat_play', label: 'the cat plays with the ball', verb: 'join', subject: 'cat', target: 'ball' },
      { id: 'act_cat_nap', label: 'the cat naps in the house', verb: 'move', subject: 'cat', target: 'house' },
    ],
    goal: {
      description: 'The cat is playing with the ball in the garden.',
      checks: [{ objectId: 'cat', roomId: 'garden' }],
    },
    joiner: 'or',
    maxRules: 1,
  },
};

const challengeRuleNot: ChallengeSeed = {
  id: 'chl_rule_not_raining',
  slug: 'rule-not-raining',
  title: 'If It Is Not Raining',
  summary: 'Use NOT: the cat only goes outside when it is not raining.',
  tier: 'both',
  ord: 3,
  kind: 'builder',
  instructionsMd: `The weather is sunny. The cat is in the house.

Build a rule with **NOT**:

WHEN it is **NOT** raining THEN the cat goes outside.

NOT flips the condition. It is sunny, so "it is not raining" is true, and the cat
can go outside. If you pick "it is raining", the condition is false and nothing
happens.`,
  starterFiles: noFiles,
  hints: [
    'Look for the WHEN chip that says NOT.',
    'It is sunny, so "it is not raining" is true.',
    'Pick the action "the cat goes outside".',
  ],
  checks: [],
  puzzle: {
    kind: 'builder',
    intro: 'Use NOT. It is sunny, so the cat may go outside.',
    scene: {
      rooms: [
        { id: 'sunny', label: 'Sunny', emoji: '☀️' },
        { id: 'raining', label: 'Raining', emoji: '🌧️' },
        { id: 'house', label: 'House', emoji: '🏠' },
        { id: 'garden', label: 'Garden', emoji: '🌳' },
      ],
      objects: [
        { id: 'weather', label: 'Weather', emoji: '🌤️', room: 'sunny' },
        { id: 'cat', label: 'Cat', emoji: '🐱', room: 'house' },
      ],
    },
    atoms: [
      { id: 'a_not_raining', label: 'it is NOT raining', subject: 'weather', verb: 'isNot', target: 'raining' },
      { id: 'a_raining', label: 'it is raining', subject: 'weather', verb: 'in', target: 'raining' },
      { id: 'a_sunny', label: 'it is sunny', subject: 'weather', verb: 'in', target: 'sunny' },
    ],
    actions: [
      { id: 'act_out', label: 'the cat goes outside', verb: 'move', subject: 'cat', target: 'garden' },
      { id: 'act_stay', label: 'the cat stays inside', verb: 'move', subject: 'cat', target: 'house' },
    ],
    goal: {
      description: 'The cat is outside in the garden.',
      checks: [{ objectId: 'cat', roomId: 'garden' }],
    },
    joiner: 'and',
    maxRules: 1,
  },
};

/* ------------------------------------------------------------------ */
/* Turtle challenges                                                   */
/* ------------------------------------------------------------------ */

const challengeTurtleReachStar: ChallengeSeed = {
  id: 'chl_turtle_reach_star',
  slug: 'turtle-reach-star',
  title: 'Reach the Star',
  summary: 'Drive the turtle to the star using Forward and Turn.',
  tier: 'both',
  ord: 4,
  kind: 'turtle',
  instructionsMd: `The turtle starts at the bottom-left corner, facing east (right).

1. Add Forward 5 to go all the way to the right edge.
2. Add Turn left so the turtle faces up.
3. Add Forward 4 to climb to the star.
4. Press Run to watch, then Check.`,
  starterFiles: noFiles,
  hints: [
    'The turtle faces east. Forward moves it to the right.',
    'Turn left makes it face north (up).',
    'Try Forward 5, Turn left, Forward 4.',
  ],
  checks: [],
  puzzle: {
    kind: 'turtle',
    intro: 'Drive the turtle to the star.',
    grid: { w: 6, h: 5 },
    start: { x: 0, y: 4, heading: 'E' },
    goal: { type: 'reach', x: 5, y: 0 },
    allowed: ['forward', 'turn'],
    maxSteps: 30,
  },
};

const challengeTurtleAroundWall: ChallengeSeed = {
  id: 'chl_turtle_around_wall',
  slug: 'turtle-around-wall',
  title: 'Walk Around the Wall',
  summary: 'The wall blocks the straight path. Go around it to reach the star.',
  tier: 'both',
  ord: 5,
  kind: 'turtle',
  instructionsMd: `The turtle starts on the left, facing east. A wall sits in the middle of the row.

You cannot go straight through the wall. Go up, over the top, and back down on
the far side.

1. Move forward until you are under the wall.
2. Turn up, go above the wall.
3. Turn right and travel across the top.
4. Turn down and finish on the star.`,
  starterFiles: noFiles,
  hints: [
    'Go forward 2, then turn left to pass above the wall.',
    'After going up 2, turn right to face east again.',
    'Cross the top, then turn right to come down to the star.',
  ],
  checks: [],
  puzzle: {
    kind: 'turtle',
    intro: 'Go up and over the wall to reach the star.',
    grid: { w: 7, h: 5 },
    start: { x: 0, y: 2, heading: 'E' },
    goal: { type: 'reach', x: 6, y: 2 },
    walls: [{ x: 3, y: 2 }],
    allowed: ['forward', 'turn'],
    maxSteps: 25,
  },
};

const challengeTurtleTwoApples: ChallengeSeed = {
  id: 'chl_turtle_two_apples',
  slug: 'turtle-two-apples',
  title: 'Collect Two Apples',
  summary: 'Walk the turtle along the path so it visits both apples.',
  tier: 'both',
  ord: 6,
  kind: 'turtle',
  instructionsMd: `Two apples sit on the path: one at the top-right corner, one below it.

Visit every dotted square. Start at the top-left, go all the way right, then turn
down and walk to the second apple.

Press Run to see the path, then Check.`,
  starterFiles: noFiles,
  hints: [
    'Walk forward until you reach the right edge.',
    'Turn right so the turtle faces down.',
    'Walk down two squares to visit the second apple.',
  ],
  checks: [],
  puzzle: {
    kind: 'turtle',
    intro: 'Visit every dotted square on the L-shaped path.',
    grid: { w: 5, h: 3 },
    start: { x: 0, y: 0, heading: 'E' },
    goal: {
      type: 'trail',
      cells: cells([
        [0, 0],
        [1, 0],
        [2, 0],
        [3, 0],
        [4, 0],
        [4, 1],
        [4, 2],
      ]),
    },
    allowed: ['forward', 'turn'],
    maxSteps: 20,
  },
};

const challengeTurtleSquare: ChallengeSeed = {
  id: 'chl_turtle_draw_square',
  slug: 'turtle-draw-square',
  title: 'Draw a Square',
  summary: 'Use Repeat 4 to draw a square around the grid.',
  tier: 'both',
  ord: 7,
  kind: 'turtle',
  instructionsMd: `A square has four equal sides and four corners.

Build this block:

1. Add a Repeat block and set it to 4.
2. Put Forward 4 and Turn right inside the repeat.
3. Press Run. The turtle should trace the dotted square.

Repeat 4 means the inside runs four times. Count the corners.`,
  starterFiles: noFiles,
  hints: [
    'Put both blocks inside the Repeat 4 block.',
    'A square needs a right turn at every corner.',
    'Try Repeat 4 of [Forward 4, Turn right].',
  ],
  checks: [],
  puzzle: {
    kind: 'turtle',
    intro: 'Use Repeat 4 to trace the dotted square.',
    grid: { w: 6, h: 6 },
    start: { x: 0, y: 0, heading: 'E' },
    goal: { type: 'trail', cells: squareTrail(4) },
    allowed: ['forward', 'turn', 'repeat'],
    maxSteps: 30,
  },
};

const challengeTurtleStaircase: ChallengeSeed = {
  id: 'chl_turtle_staircase',
  slug: 'turtle-draw-staircase',
  title: 'Draw a Staircase',
  summary: 'Repeat a step-and-turn pattern to draw a staircase.',
  tier: 'both',
  ord: 8,
  kind: 'turtle',
  instructionsMd: `A staircase is a pattern that repeats.

Each step goes: forward, turn up, forward, turn back to the right.

1. Add a Repeat block and set it to 3.
2. Inside, add Forward 1, Turn left, Forward 1, Turn right.
3. Press Run and watch the staircase climb.

The whole block repeats three times.`,
  starterFiles: noFiles,
  hints: [
    'Each stair is four blocks: forward, left, forward, right.',
    'Repeat that whole group 3 times.',
    'Check that the last block inside the repeat is Turn right.',
  ],
  checks: [],
  puzzle: {
    kind: 'turtle',
    intro: 'Repeat a step-and-turn pattern to climb the staircase.',
    grid: { w: 5, h: 4 },
    start: { x: 0, y: 3, heading: 'E' },
    goal: {
      type: 'trail',
      cells: cells([
        [0, 3],
        [1, 3],
        [1, 2],
        [2, 2],
        [2, 1],
        [3, 1],
        [3, 0],
      ]),
    },
    allowed: ['forward', 'turn', 'repeat'],
    maxSteps: 20,
  },
};

/* ------------------------------------------------------------------ */
/* Sequence challenges                                                 */
/* ------------------------------------------------------------------ */

const challengeOrderMorning: ChallengeSeed = {
  id: 'chl_order_morning',
  slug: 'order-morning-routine',
  title: 'The Morning Routine',
  summary: 'Put the morning steps in a sensible order.',
  tier: 'both',
  ord: 9,
  kind: 'sequence',
  instructionsMd: `Here are five morning steps, all jumbled up.

Drag them into order, or use the up and down buttons. Start with what you do
first, and finish with what you do last.

When it looks right, press Check.`,
  starterFiles: noFiles,
  hints: [
    'You cannot brush your teeth before you wake up.',
    'Pack your bag just before you leave.',
    'A sensible order: wake up, brush teeth, get dressed, eat, pack bag.',
  ],
  checks: [],
  puzzle: {
    kind: 'sequence',
    prompt: 'Put the morning steps in order.',
    items: [
      { id: 'brush', label: 'Brush your teeth', emoji: '🦷' },
      { id: 'wake', label: 'Wake up', emoji: '🌞' },
      { id: 'bag', label: 'Pack your bag', emoji: '🎒' },
      { id: 'dress', label: 'Get dressed', emoji: '👕' },
      { id: 'eat', label: 'Eat breakfast', emoji: '🥣' },
    ],
    correctOrder: ['wake', 'brush', 'dress', 'eat', 'bag'],
  },
};

const challengeOrderSandwich: ChallengeSeed = {
  id: 'chl_order_sandwich',
  slug: 'order-make-a-sandwich',
  title: 'Make a Sandwich',
  summary: 'Order the sandwich steps so nothing falls apart.',
  tier: 'both',
  ord: 10,
  kind: 'sequence',
  instructionsMd: `Making a sandwich has steps that must happen in the right order.

Put them in order. Watch out: washing your hands comes before touching food, and
the plate comes at the end.

Drag or use the arrow buttons, then press Check.`,
  starterFiles: noFiles,
  hints: [
    'Wash your hands before you touch the bread.',
    'You cannot spread butter before you have bread.',
    'The plate is the very last step.',
  ],
  checks: [],
  puzzle: {
    kind: 'sequence',
    prompt: 'Put the sandwich steps in order.',
    items: [
      { id: 'fill', label: 'Add the filling', emoji: '🥪' },
      { id: 'wash', label: 'Wash your hands', emoji: '🧼' },
      { id: 'bread', label: 'Get two slices of bread', emoji: '🍞' },
      { id: 'plate', label: 'Put it on a plate', emoji: '🍽️' },
      { id: 'butter', label: 'Spread the butter', emoji: '🧈' },
    ],
    correctOrder: ['wash', 'bread', 'butter', 'fill', 'plate'],
  },
};

const challengeOrderDance: ChallengeSeed = {
  id: 'chl_order_dance',
  slug: 'order-dance-moves',
  title: 'The Dance',
  summary: 'Order the dance moves — begin with the clap and bow at the end.',
  tier: 'both',
  ord: 11,
  kind: 'sequence',
  instructionsMd: `Here is a little dance, but the moves are out of order.

There is a tricky step: the **bow** belongs at the very end. If you put it first,
the dance is upside down.

Drag the moves or use the arrow buttons, then press Check.`,
  starterFiles: noFiles,
  hints: [
    'A dance starts with the clap.',
    'The bow is the finale, so it goes last.',
    'Try: clap, stomp, jump, spin, bow.',
  ],
  checks: [],
  puzzle: {
    kind: 'sequence',
    prompt: 'Put the dance moves in order.',
    items: [
      { id: 'spin', label: 'Spin around', emoji: '🌀' },
      { id: 'clap', label: 'Clap your hands', emoji: '👏' },
      { id: 'bow', label: 'Take a bow', emoji: '🙇' },
      { id: 'stomp', label: 'Stomp your feet', emoji: '👣' },
      { id: 'jump', label: 'Jump twice', emoji: '🦘' },
    ],
    correctOrder: ['clap', 'stomp', 'jump', 'spin', 'bow'],
  },
};

/* ------------------------------------------------------------------ */
/* Predict-the-rule (choice)                                           */
/* ------------------------------------------------------------------ */

const challengePredictRule: ChallengeSeed = {
  id: 'chl_predict_the_rule',
  slug: 'predict-the-rule',
  title: 'Which Rule Fires?',
  summary: 'Read two rules and a scene, then pick the rule that runs.',
  tier: 'both',
  ord: 12,
  kind: 'choice',
  instructionsMd: `Two rules are running at the same time.

The scene: the door is **open**, the cat is **inside**, and the sun is **not
shining**.

Which rule fires? Pick one card.`,
  starterFiles: noFiles,
  hints: [
    'Check each rule one at a time against the scene.',
    'Rule A needs the door open AND the cat inside.',
    'The sun is not shining, so Rule B cannot fire.',
  ],
  checks: [],
  puzzle: {
    kind: 'choice',
    prompt: 'Which rule fires in this scene?',
    language: 'text',
    code: `Rule A: WHEN the door is open AND the cat is inside THEN the cat goes outside

Rule B: WHEN the sun is shining THEN the cat goes outside`,
    options: [
      { id: 'a', text: 'Rule A fires.', correct: true },
      { id: 'b', text: 'Rule B fires.', correct: false },
      { id: 'c', text: 'Both rules fire.', correct: false },
      { id: 'd', text: 'No rule fires.', correct: false },
    ],
    explain:
      'Rule A needs the door open and the cat inside. Both are true, so it fires. The sun is not shining, so Rule B does not. Only Rule A runs.',
  },
};

/* ------------------------------------------------------------------ */
/* Exports                                                             */
/* ------------------------------------------------------------------ */

export const STAGE0_LESSONS: LessonSeed[] = [
  lessonRulesAroundYou,
  lessonTurtleFirstSteps,
  lessonTurtleRepeat,
  lessonOrderMatters,
];

export const STAGE0_CHALLENGES: ChallengeSeed[] = [
  challengeRuleAnd,
  challengeRuleOr,
  challengeRuleNot,
  challengeTurtleReachStar,
  challengeTurtleAroundWall,
  challengeTurtleTwoApples,
  challengeTurtleSquare,
  challengeTurtleStaircase,
  challengeOrderMorning,
  challengeOrderSandwich,
  challengeOrderDance,
  challengePredictRule,
];
