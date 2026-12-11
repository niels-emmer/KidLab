/**
 * Stage 1 — Logic before syntax.
 *
 * Eight modules that come BEFORE any HTML/CSS/JS. They follow the published K-8
 * trajectory for conditionals (Rich et al., 2018) and are designed against the
 * documented misconceptions for 8-9 year olds (ICER 2025, Koli Calling 2024/25):
 *   - both branches execute
 *   - "if" read as "as soon as" / "wait until"
 *   - OR read as exclusive-or
 *   - repeat n runs n+1 times
 *
 * Lesson ords 1-8 belong to this file; the original six modules are renumbered
 * to 9-14 in curriculum.ts.
 *
 * NOTE: contentMd is a template literal. Do not use backticks or ${ inside it.
 * Use 4-space indented blocks for code in markdown.
 */

import type { LessonSeed, ChallengeSeed } from './curriculum';
import type { RWPuzzle } from '../lib/ruleworld';

/* ------------------------------------------------------------------ */
/* Shared bits                                                         */
/* ------------------------------------------------------------------ */

const noFiles = { html: '', css: '', js: '' };

function unplugged(title: string) {
  return { title, files: noFiles };
}

/* ------------------------------------------------------------------ */
/* M1 — Rules of the World                                             */
/* ------------------------------------------------------------------ */

const lessonTruth: LessonSeed = {
  id: 'lsn_truth_and_rules',
  slug: 'truth-and-rules',
  title: 'Rules of the World',
  summary: 'Some sentences are true, some are false, and some are not sentences at all. Every action has a cause.',
  tier: 'both',
  ord: 1,
  kind: 'unplugged',
  contentMd: `# Rules of the World

Before you write any code, you need one superpower: telling the difference
between a sentence that can be **true** or **false**, and an instruction that
just tells you to **do** something.

This whole module is a game you play away from the screen. Grab a grown-up.

## 1. Look at the room

Imagine this room:

- the door is **open**
- the cat is **inside**
- the sun is **shining**

Now read these four cards out loud:

    The door is open.
    The cat is outside.
    Open the door!
    The sun is blue.

Three of them are *statements*. A statement is something that is either true
or false right now. One of them is not a statement at all.

## 2. Sort them

Make three piles:

- **TRUE right now** — the door is open, the sun is shining
- **FALSE right now** — the cat is outside, the sun is blue
- **NOT A STATEMENT** — "Open the door!" is a *command*. It is not true and it
  is not false. You cannot say "that's a lie" about an instruction.

This pile is the important one. Computers have two different kinds of words:

- **conditions** — "the door is open" (true or false)
- **commands** — "open the door" (do it)

Every rule you will ever write has a condition on one side and a command on the
other side.

## 3. Find the cause

Look around the room and finish these sentences:

- The cat is outside **because** ...
- The light is on **because** ...

Nothing happens for no reason. Every action has a **cause**. That is the seed of
every "if" you will ever write.

## 4. The tricky card

Here is a sentence that catches almost everybody:

    The cat is outside.

Is it true? You cannot know! It depends on the room. That is fine — a statement
does not have to be true. It only has to be **able** to be true or false.

## Try it

When you are ready, take the **True, False, or Not a Sentence?** challenge. It
asks which of four cards is a statement that is true right now.

Then build your own quiz in **Quiz Show**.

## Remember

- A **statement** can be true or false.
- A **command** tells you to do something. It is neither.
- Every action has a **cause**.
`,
  diagram: {
    title: 'Two kinds of words',
    nodes: [
      { id: 'cond', label: 'CONDITION — true or false' },
      { id: 'cmd', label: 'COMMAND — do this' },
      { id: 'rule', label: 'RULE — WHEN condition THEN command' },
    ],
    edges: [
      { from: 'cond', to: 'rule', label: 'the WHEN side' },
      { from: 'cmd', to: 'rule', label: 'the THEN side' },
    ],
  },
  videoUrl: null,
  videoPath: null,
  starter: unplugged('No editor needed — this one is unplugged'),
};

const challengeTruth: ChallengeSeed = {
  id: 'chl_rules_of_the_world',
  slug: 'rules-of-the-world',
  title: 'True, False, or Not a Sentence?',
  summary: 'Pick the card that is a statement and is true right now.',
  tier: 'both',
  ord: 1,
  kind: 'choice',
  instructionsMd: `The room right now:

- the door is **open**
- the cat is **inside**
- the sun is **shining**

Which card is a **statement** that is **true right now**?

Careful: one of the cards is a command, not a statement.`,
  starterFiles: noFiles,
  hints: [
    'A command tells you to do something. It cannot be true or false.',
    'Read each card and ask: could someone say "that is false" about it?',
    'The cat is inside. So any card about the cat being outside is false.',
  ],
  checks: [],
  puzzle: {
    kind: 'choice',
    prompt: 'Which card is a statement that is true right now?',
    options: [
      { id: 'a', text: 'The door is open.', correct: true },
      { id: 'b', text: 'The cat is outside.', correct: false },
      { id: 'c', text: 'Open the door!', correct: false },
      { id: 'd', text: 'The sun is blue.', correct: false },
    ],
    explain:
      'The door is open, so that statement is true. "Open the door!" is a command, not a statement — it cannot be true or false. The other two are statements, but they are false right now.',
  },
};

/* ------------------------------------------------------------------ */
/* M2 — When This, Then That                                           */
/* ------------------------------------------------------------------ */

const catAndDoor: RWPuzzle = {
  kind: 'ruleworld',
  intro:
    'Two rooms. In both of them the door is open and the cat is inside. Get the cat outside in both rooms using ONE rule.',
  goal: 'The cat is OUTSIDE in both rooms.',
  things: [
    { id: 'door', emoji: '🚪', label: 'Door' },
    { id: 'cat', emoji: '🐱', label: 'Cat' },
    { id: 'sun', emoji: '☀️', label: 'Sun' },
  ],
  worlds: [
    {
      id: 'w_sunny',
      label: 'Sunny room',
      state: {
        door: { state: 'open' },
        cat: { place: 'inside' },
        sun: { state: 'shining' },
      },
    },
    {
      id: 'w_cloudy',
      label: 'Cloudy room',
      state: {
        door: { state: 'open' },
        cat: { place: 'inside' },
        sun: { state: 'cloudy' },
      },
    },
  ],
  goalWhen: [{ thing: 'cat', prop: 'place', value: 'outside' }],
  ticks: 2,
  palette: [
    {
      id: 'r_sun',
      text: 'WHEN the sun is SHINING → the cat goes OUTSIDE',
      when: [{ thing: 'sun', prop: 'state', value: 'shining' }],
      then: [{ thing: 'cat', prop: 'place', set: 'outside' }],
    },
    {
      id: 'r_open',
      text: 'WHEN the door is OPEN → the cat goes OUTSIDE',
      when: [{ thing: 'door', prop: 'state', value: 'open' }],
      then: [{ thing: 'cat', prop: 'place', set: 'outside' }],
    },
    {
      id: 'r_shut',
      text: 'WHEN the door is SHUT → the cat goes OUTSIDE',
      when: [{ thing: 'door', prop: 'state', value: 'shut' }],
      then: [{ thing: 'cat', prop: 'place', set: 'outside' }],
    },
  ],
  answer: ['r_open'],
};

const lessonWhenThen: LessonSeed = {
  id: 'lsn_when_then',
  slug: 'when-then',
  title: 'When This, Then That',
  summary: 'A rule has two halves: WHEN something is true, THEN something happens.',
  tier: 'both',
  ord: 2,
  kind: 'unplugged',
  contentMd: `# When This, Then That

You already know that the door being open is a **cause**. Now let us turn that
into a rule the computer can follow.

## 1. The shape of a rule

Every rule has the same shape:

    WHEN  (something is true)
    THEN  (do something)

That is it. That is all an "if" is.

    WHEN the door is OPEN
    THEN the cat goes OUTSIDE

Read it out loud. The WHEN part is the **condition**. The THEN part is the
**command**. The computer checks the condition. If it is true, it does the
command.

## 2. One room is not enough

Here is the trick. A rule that only works in one room is not a good rule.

Room 1: door open, sun shining, cat inside.
Room 2: door open, sun cloudy, cat inside.

Both rooms have the door open. Only one has sun. Which rule gets the cat out of
**both** rooms?

- "WHEN the sun is shining" — works in room 1 only.
- "WHEN the door is open" — works in both. ✅

## 3. Try it

Open **The Cat and the Door** challenge. You get a room with a door, a cat and a
sun, plus three rule cards. Pick one rule, then press **Try it** and watch the
world change.

The challenge checks **both** rooms. If your rule only works in the sunny room,
it will tell you which room failed.

Then build your own weather rules in **Weather Window**.

## 4. What you just learned

- A condition can be **true** or **false**.
- A rule only fires when its condition is **true**.
- A good rule works in **every** room you test it in, not just the first one.

## Remember

    WHEN the door is OPEN → the cat goes OUTSIDE
`,
  diagram: {
    title: 'One rule, two halves',
    steps: [
      'Look at the room',
      'Is the WHEN part true?',
      'If yes: do the THEN part',
      'If no: do nothing at all',
    ],
  },
  videoUrl: null,
  videoPath: null,
  starter: unplugged('No editor needed — this one is a puzzle'),
};

const challengeWhenThen: ChallengeSeed = {
  id: 'chl_cat_and_the_door',
  slug: 'cat-and-the-door',
  title: 'The Cat and the Door',
  summary: 'One rule, two rooms. Get the cat outside in both.',
  tier: 'both',
  ord: 2,
  kind: 'ruleworld',
  instructionsMd: `Both rooms have an **open door** and a cat **inside**.

Pick the rule that gets the cat outside in **both** rooms.

Press **Try it** to watch. Press **Check** when both rooms show the cat outside.`,
  starterFiles: noFiles,
  hints: [
    'Ask which thing is the same in both rooms.',
    'The door is open in both rooms. The sun is not.',
    'Choose the rule that starts with "WHEN the door is OPEN".',
  ],
  checks: [],
  puzzle: catAndDoor,
};

/* ------------------------------------------------------------------ */
/* M3 — Otherwise                                                      */
/* ------------------------------------------------------------------ */

const otherwisePuzzle: RWPuzzle = {
  kind: 'ruleworld',
  intro:
    'Now the cat has to go the right way in each room: outside when the sun is shining, inside when it is cloudy. One rule is not enough.',
  goal: 'Cat is OUTSIDE when sunny, and INSIDE when cloudy.',
  things: [
    { id: 'sun', emoji: '☀️', label: 'Sun' },
    { id: 'cat', emoji: '🐱', label: 'Cat' },
  ],
  worlds: [
    {
      id: 'w_sunny',
      label: 'Sunny room',
      state: { sun: { state: 'shining' }, cat: { place: 'inside' } },
      goalWhen: [{ thing: 'cat', prop: 'place', value: 'outside' }],
    },
    {
      id: 'w_cloudy',
      label: 'Cloudy room',
      state: { sun: { state: 'cloudy' }, cat: { place: 'outside' } },
      goalWhen: [{ thing: 'cat', prop: 'place', value: 'inside' }],
    },
  ],
  ticks: 3,
  palette: [
    {
      id: 'r_sunny',
      text: 'WHEN the sun is SHINING → the cat goes OUTSIDE',
      when: [{ thing: 'sun', prop: 'state', value: 'shining' }],
      then: [{ thing: 'cat', prop: 'place', set: 'outside' }],
    },
    {
      id: 'r_trap',
      text: 'WHEN the sun is SHINING → the cat goes INSIDE',
      when: [{ thing: 'sun', prop: 'state', value: 'shining' }],
      then: [{ thing: 'cat', prop: 'place', set: 'inside' }],
    },
    {
      id: 'r_cloudy',
      text: 'WHEN the sun is NOT shining → the cat goes INSIDE',
      when: [{ thing: 'sun', prop: 'state', op: 'isNot', value: 'shining' }],
      then: [{ thing: 'cat', prop: 'place', set: 'inside' }],
    },
  ],
  answer: ['r_sunny', 'r_cloudy'],
};

const lessonOtherwise: LessonSeed = {
  id: 'lsn_otherwise',
  slug: 'otherwise',
  title: 'Otherwise',
  summary: 'Two states, two actions. Only ever ONE branch runs — never both.',
  tier: 'both',
  ord: 3,
  kind: 'unplugged',
  contentMd: `# Otherwise

Sometimes a condition has **two** possible answers, and each answer needs its
own action.

    WHEN the sun is SHINING   → the cat goes OUTSIDE
    WHEN the sun is NOT shining → the cat goes INSIDE

Together these two rules cover every case. This is what "else" means.

## 1. The biggest mistake in this whole course

Here is the mistake almost everyone makes:

> "The cat goes outside when it is sunny, so it goes inside when it is cloudy —
> and it does **both**."

No! The cat cannot be in two places. Look at the rules again. In the cloudy
room, the first rule's condition is **false**. A false condition means: do
nothing. Nothing at all.

**Only one branch ever runs.** The other one is completely skipped.

## 2. Check the room, not your memory

A good habit: before you say what happens, look at the room and answer one
question — *is the WHEN part true right now?*

- Sunny room. Is "the sun is shining" true? Yes → outside.
- Cloudy room. Is "the sun is shining" true? No → the first rule does nothing.
  The second rule says "when the sun is NOT shining" → true → inside.

## 3. It does not wait

One more trap. Some people read

    WHEN the sun is shining → the cat goes outside

as "the cat waits until the sun shines". That is wrong too. The computer does
not sit and wait. It **checks once**, acts, and moves on. If the sun is not
shining, it simply does not act.

In the challenge you press **Try it** yourself. Each press is one check. The
computer is not watching the sky between presses. You are.

## 4. Try it

**Otherwise** challenge: sunny room has the cat inside, cloudy room has the cat
outside. Both need to swap. There is a sneaky card in there that fires at the
same time as the right one — watch the order the effects land in.

Then build your own weather rules in **Weather Window**.

## Remember

- Two rules can cover two states.
- A false condition means **do nothing**.
- Only **one** branch runs, ever.
`,
  diagram: {
    title: 'One condition, two branches',
    nodes: [
      { id: 'q', label: 'IS the sun shining?' },
      { id: 'yes', label: 'THEN: cat goes OUTSIDE' },
      { id: 'no', label: 'OTHERWISE: cat goes INSIDE' },
    ],
    edges: [
      { from: 'q', to: 'yes', label: 'true' },
      { from: 'q', to: 'no', label: 'false' },
    ],
  },
  videoUrl: null,
  videoPath: null,
  starter: unplugged('No editor needed — this one is a puzzle'),
};

const challengeOtherwise: ChallengeSeed = {
  id: 'chl_otherwise',
  slug: 'otherwise',
  title: 'Otherwise',
  summary: 'Sunny means outside, cloudy means inside. Pick the two rules that do it.',
  tier: 'both',
  ord: 3,
  kind: 'ruleworld',
  instructionsMd: `Two rooms need **different** answers:

- Sunny room: the cat should be **outside** (it starts inside).
- Cloudy room: the cat should be **inside** (it starts outside).

You will need **two** rules. Watch out: one card fires at the same time as a
correct one and ruins it.`,
  starterFiles: noFiles,
  hints: [
    'One rule cannot cover two different rooms. You need one for each state.',
    'You need a "NOT shiny" rule for the cloudy room.',
    'Avoid the card that sends the cat INSIDE when the sun IS shining.',
  ],
  checks: [],
  puzzle: otherwisePuzzle,
};

/* ------------------------------------------------------------------ */
/* M4 — And / Or / Not                                                 */
/* ------------------------------------------------------------------ */

const andPuzzle: RWPuzzle = {
  kind: 'ruleworld',
  intro:
    'Now the cat only goes out when BOTH things are true: the door is open AND the sun is shining. Three rooms to survive.',
  goal: 'Cat OUTSIDE only in the room where the door is open AND the sun is shining.',
  things: [
    { id: 'door', emoji: '🚪', label: 'Door' },
    { id: 'sun', emoji: '☀️', label: 'Sun' },
    { id: 'cat', emoji: '🐱', label: 'Cat' },
  ],
  worlds: [
    {
      id: 'w_both',
      label: 'Door open + sunny',
      state: {
        door: { state: 'open' },
        sun: { state: 'shining' },
        cat: { place: 'inside' },
      },
      goalWhen: [{ thing: 'cat', prop: 'place', value: 'outside' }],
    },
    {
      id: 'w_cloudy',
      label: 'Door open + cloudy',
      state: {
        door: { state: 'open' },
        sun: { state: 'cloudy' },
        cat: { place: 'inside' },
      },
      goalWhen: [{ thing: 'cat', prop: 'place', value: 'inside' }],
    },
    {
      id: 'w_shut',
      label: 'Door shut + sunny',
      state: {
        door: { state: 'shut' },
        sun: { state: 'shining' },
        cat: { place: 'inside' },
      },
      goalWhen: [{ thing: 'cat', prop: 'place', value: 'inside' }],
    },
  ],
  ticks: 2,
  palette: [
    {
      id: 'r_open',
      text: 'WHEN the door is OPEN → the cat goes OUTSIDE',
      when: [{ thing: 'door', prop: 'state', value: 'open' }],
      then: [{ thing: 'cat', prop: 'place', set: 'outside' }],
    },
    {
      id: 'r_and',
      text: 'WHEN the door is OPEN AND the sun is SHINING → the cat goes OUTSIDE',
      when: [
        { thing: 'door', prop: 'state', value: 'open' },
        { thing: 'sun', prop: 'state', value: 'shining' },
      ],
      then: [{ thing: 'cat', prop: 'place', set: 'outside' }],
    },
    {
      id: 'r_or',
      text: 'WHEN the door is OPEN OR the sun is SHINING → the cat goes OUTSIDE',
      any: [
        { thing: 'door', prop: 'state', value: 'open' },
        { thing: 'sun', prop: 'state', value: 'shining' },
      ],
      then: [{ thing: 'cat', prop: 'place', set: 'outside' }],
    },
  ],
  answer: ['r_and'],
};

const orPuzzle: RWPuzzle = {
  kind: 'ruleworld',
  intro:
    'You earn the badge if your shirt is blue OR your trousers are blue. Not both — just at least one. Four outfits.',
  goal: 'Badge EARNED when at least one blue thing is worn, and not otherwise.',
  things: [
    { id: 'shirt', emoji: '👕', label: 'Shirt' },
    { id: 'trousers', emoji: '👖', label: 'Trousers' },
    { id: 'badge', emoji: '🎖️', label: 'Badge' },
  ],
  worlds: [
    {
      id: 'w_both_blue',
      label: 'Blue shirt + blue trousers',
      state: {
        shirt: { color: 'blue' },
        trousers: { color: 'blue' },
        badge: { state: 'none' },
      },
      goalWhen: [{ thing: 'badge', prop: 'state', value: 'earned' }],
    },
    {
      id: 'w_shirt_only',
      label: 'Blue shirt + red trousers',
      state: {
        shirt: { color: 'blue' },
        trousers: { color: 'red' },
        badge: { state: 'none' },
      },
      goalWhen: [{ thing: 'badge', prop: 'state', value: 'earned' }],
    },
    {
      id: 'w_trousers_only',
      label: 'Red shirt + blue trousers',
      state: {
        shirt: { color: 'red' },
        trousers: { color: 'blue' },
        badge: { state: 'none' },
      },
      goalWhen: [{ thing: 'badge', prop: 'state', value: 'earned' }],
    },
    {
      id: 'w_neither',
      label: 'Red shirt + red trousers',
      state: {
        shirt: { color: 'red' },
        trousers: { color: 'red' },
        badge: { state: 'none' },
      },
      goalWhen: [{ thing: 'badge', prop: 'state', value: 'none' }],
    },
  ],
  ticks: 2,
  palette: [
    {
      id: 'r_and',
      text: 'WHEN the shirt is BLUE AND the trousers are BLUE → badge EARNED',
      when: [
        { thing: 'shirt', prop: 'color', value: 'blue' },
        { thing: 'trousers', prop: 'color', value: 'blue' },
      ],
      then: [{ thing: 'badge', prop: 'state', set: 'earned' }],
    },
    {
      id: 'r_or',
      text: 'WHEN the shirt is BLUE OR the trousers are BLUE → badge EARNED',
      any: [
        { thing: 'shirt', prop: 'color', value: 'blue' },
        { thing: 'trousers', prop: 'color', value: 'blue' },
      ],
      then: [{ thing: 'badge', prop: 'state', set: 'earned' }],
    },
    {
      id: 'r_not',
      text: 'WHEN the shirt is NOT blue → badge EARNED',
      when: [{ thing: 'shirt', prop: 'color', op: 'isNot', value: 'blue' }],
      then: [{ thing: 'badge', prop: 'state', set: 'earned' }],
    },
  ],
  answer: ['r_or'],
};

const lessonAndOrNot: LessonSeed = {
  id: 'lsn_and_or_not',
  slug: 'and-or-not',
  title: 'And · Or · Not',
  summary: 'Two conditions at once. AND is picky, OR is generous, NOT flips it.',
  tier: 'both',
  ord: 4,
  kind: 'unplugged',
  contentMd: `# And · Or · Not

Sometimes one condition is not enough, because two things have to be true at the
same time.

## 1. AND is picky

    WHEN the door is OPEN **AND** the sun is SHINING → the cat goes outside

AND means **both**. If the door is open but it is cloudy, the rule does nothing.
Picky.

Make a table and fill it in by hand:

| Door open? | Sun shining? | Cat goes out? |
|---|---|---|
| yes | yes | yes |
| yes | no | no |
| no | yes | no |
| no | no | no |

Only the first row. That is AND.

## 2. OR is generous

    WHEN the shirt is BLUE **OR** the trousers are BLUE → badge earned

OR means **at least one**. Not one or the other — *at least one*.

| Blue shirt? | Blue trousers? | Badge? |
|---|---|---|
| yes | yes | **yes** |
| yes | no | yes |
| no | yes | yes |
| no | no | no |

Look closely at the first row. **Both** blue, and you **still** get the badge.

This is where everyday English tricks you. When someone asks "tea or coffee?"
they mean *one of them*. Programming's OR does not work like that. In code, OR
means "one is enough, and two is also fine".

## 3. NOT flips it

    WHEN the sun is NOT shining → the cat goes inside

NOT takes a true thing and makes it false, and a false thing and makes it true.
That is all.

Big kids' trick: you can use NOT to say "and this is *not* true".

    WHEN the door is OPEN AND the sun is NOT shining → the cat stays inside

## 4. Reading a big rule

Read the whole rule out loud, left to right, and translate each joiner:

- AND → "and also"
- OR → "or at least one of these"
- NOT → "is not"

If you can say it in English, you can read the rule.

## Try it

Two challenges here:

1. **Both at Once** — the cat needs the door open AND the sun shining.
2. **Badge Day** — a blue shirt OR blue trousers earns the badge.

The Badge Day challenge has an outfit where **both** are blue. Decide what
happens before you press Try it.

Then build your own rules in **Rule Playground**.
`,
  diagram: {
    title: 'AND vs OR',
    steps: ['AND: both must be true', 'OR: at least one must be true', 'NOT: flips true and false'],
  },
  videoUrl: null,
  videoPath: null,
  starter: unplugged('No editor needed — these are puzzles'),
};

const challengeAnd: ChallengeSeed = {
  id: 'chl_both_at_once',
  slug: 'both-at-once',
  title: 'Both at Once',
  summary: 'The cat only goes out when the door is open AND the sun is shining.',
  tier: 'both',
  ord: 4,
  kind: 'ruleworld',
  instructionsMd: `Three rooms:

- door open, sun shining → cat should be **outside**
- door open, sun cloudy → cat should stay **inside**
- door shut, sun shining → cat should stay **inside**

Only one rule does this. The other two are too generous.`,
  starterFiles: noFiles,
  hints: [
    'A rule that only needs the door is too generous — it fires in the cloudy room.',
    'A rule that only needs the sun is too generous too.',
    'You need a rule whose WHEN has two parts joined by AND.',
  ],
  checks: [],
  puzzle: andPuzzle,
};

const challengeOr: ChallengeSeed = {
  id: 'chl_badge_day',
  slug: 'badge-day',
  title: 'Badge Day',
  summary: 'Blue shirt OR blue trousers earns the badge — including when both are blue.',
  tier: 'both',
  ord: 5,
  kind: 'ruleworld',
  instructionsMd: `Four outfits. You earn the badge if **at least one** blue thing is worn.

Watch the outfit where the shirt **and** the trousers are both blue. That one
catches almost everybody.

The last outfit is entirely red — the badge must stay **none** there.`,
  starterFiles: noFiles,
  hints: [
    'AND is too picky: it fails the outfits with only one blue thing.',
    'NOT blue is the opposite of what you want.',
    'OR means at least one — and two also counts.',
  ],
  checks: [],
  puzzle: orPuzzle,
};

/* ------------------------------------------------------------------ */
/* M5 — Step by Step                                                   */
/* ------------------------------------------------------------------ */

const lessonSequence: LessonSeed = {
  id: 'lsn_step_by_step',
  slug: 'step-by-step',
  title: 'Step by Step',
  summary: 'Order matters. A computer does exactly what you say, in exactly the order you say it.',
  tier: 'both',
  ord: 5,
  kind: 'unplugged',
  contentMd: `# Step by Step

Conditions decide **whether**. Order decides **what happens first**. Both matter.

## 1. Play the robot

You need a grown-up for this one. You are the programmer. They are the robot.

Write four cards for the cat to get to its bowl:

    walk to the door
    open the door
    walk through the door
    eat the food

Now shuffle them and read them out. Your grown-up must do **exactly** what each
card says, in that order, and nothing more.

If "walk through the door" comes before "open the door", they walk into a closed
door. That is not them being silly. That is your program.

## 2. A computer is not clever

This is the important idea, so here it is plainly:

> A computer does exactly what you say, in exactly the order you say it, and
> nothing else.

It does not fill in the missing step. It does not notice that the door is
closed. It does not guess what you meant.

## 3. Find the broken step

Put the cards in a wrong order on purpose. Then ask: **which single card is in
the wrong place?**

That is debugging. You are not rewriting everything. You are looking for the one
step that is out of order. You will do this a lot when you write real code.

## 4. Steps can repeat

Some programs are just the same step over and over:

    take a step
    take a step
    take a step

Later you will learn to say "take three steps" once instead of three times.
That is a **loop**, and it is module 7.

## Try it

Take the **Order the Steps** challenge. Four orderings, one of them works.

Then build your own sequence in **Step Sequencer**.
`,
  diagram: {
    title: 'A sequence',
    steps: [
      '1. Walk to the door',
      '2. Open the door',
      '3. Walk through',
      '4. Eat the food',
    ],
  },
  videoUrl: null,
  videoPath: null,
  starter: unplugged('No editor needed — this one is unplugged'),
};

const challengeSequence: ChallengeSeed = {
  id: 'chl_order_the_steps',
  slug: 'order-the-steps',
  title: 'Order the Steps',
  summary: 'The cat wants its food. Which order actually works?',
  tier: 'both',
  ord: 6,
  kind: 'choice',
  instructionsMd: `The cat is inside and wants to eat. These four steps are in the **wrong** order.

Which ordering works?

Remember: the computer does exactly what you say, in exactly that order.`,
  starterFiles: noFiles,
  hints: [
    'You cannot walk through a door that is closed.',
    'You cannot eat before you reach the bowl.',
    'The door step has to come before the walking-through step.',
  ],
  checks: [],
  puzzle: {
    kind: 'choice',
    prompt: 'Which order gets the cat fed?',
    code: `walk to the door
open the door
walk through the door
eat the food`,
    options: [
      {
        id: 'a',
        text: 'walk through the door → open the door → walk to the door → eat the food',
        correct: false,
      },
      {
        id: 'b',
        text: 'walk to the door → open the door → walk through the door → eat the food',
        correct: true,
      },
      {
        id: 'c',
        text: 'eat the food → walk to the door → open the door → walk through the door',
        correct: false,
      },
      {
        id: 'd',
        text: 'open the door → eat the food → walk to the door → walk through the door',
        correct: false,
      },
    ],
    explain:
      'First get to the door, then open it, then go through it, then eat. Every other ordering has the cat walking through a closed door or eating food it has not reached yet.',
  },
};

/* ------------------------------------------------------------------ */
/* M6 — When It Happens (events)                                       */
/* ------------------------------------------------------------------ */

const eventPuzzle: RWPuzzle = {
  kind: 'ruleworld',
  intro:
    'This rule only runs WHEN the button is pressed. But pressing the button is not the only thing that matters.',
  goal: 'The cat jumps only when the button is pressed AND the door is open.',
  things: [
    { id: 'button', emoji: '🔴', label: 'Button' },
    { id: 'door', emoji: '🚪', label: 'Door' },
    { id: 'cat', emoji: '🐱', label: 'Cat' },
  ],
  worlds: [
    {
      id: 'w_pressed_open',
      label: 'Pressed + door open',
      state: {
        button: { pressed: 'pressed' },
        door: { state: 'open' },
        cat: { place: 'on the mat' },
      },
      goalWhen: [{ thing: 'cat', prop: 'place', value: 'jumping' }],
    },
    {
      id: 'w_pressed_shut',
      label: 'Pressed + door shut',
      state: {
        button: { pressed: 'pressed' },
        door: { state: 'shut' },
        cat: { place: 'on the mat' },
      },
      goalWhen: [{ thing: 'cat', prop: 'place', value: 'on the mat' }],
    },
    {
      id: 'w_not_pressed',
      label: 'Not pressed + door open',
      state: {
        button: { pressed: 'waiting' },
        door: { state: 'open' },
        cat: { place: 'on the mat' },
      },
      goalWhen: [{ thing: 'cat', prop: 'place', value: 'on the mat' }],
    },
  ],
  ticks: 2,
  palette: [
    {
      id: 'r_event',
      text: 'WHEN the button is PRESSED AND the door is OPEN → the cat JUMPS',
      when: [
        { thing: 'button', prop: 'pressed', value: 'pressed' },
        { thing: 'door', prop: 'state', value: 'open' },
      ],
      then: [{ thing: 'cat', prop: 'place', set: 'jumping' }],
    },
    {
      id: 'r_event_only',
      text: 'WHEN the button is PRESSED → the cat JUMPS',
      when: [{ thing: 'button', prop: 'pressed', value: 'pressed' }],
      then: [{ thing: 'cat', prop: 'place', set: 'jumping' }],
    },
    {
      id: 'r_door_only',
      text: 'WHEN the door is OPEN → the cat JUMPS',
      when: [{ thing: 'door', prop: 'state', value: 'open' }],
      then: [{ thing: 'cat', prop: 'place', set: 'jumping' }],
    },
  ],
  answer: ['r_event'],
};

const lessonEvents: LessonSeed = {
  id: 'lsn_when_it_happens',
  slug: 'when-it-happens',
  title: 'When It Happens',
  summary: 'Some rules do not run on a timer. They run when something happens — a click, a tap, a press.',
  tier: 'both',
  ord: 6,
  kind: 'unplugged',
  contentMd: `# When It Happens

Every rule so far ran once per turn, when you pressed **Try it**. In a real app,
rules fire because **something happened**.

## 1. An event is a thing that happened

- a button was clicked
- a key was pressed
- a page finished loading
- a balloon was tapped

We call these **events**. An event is not a statement about the world. It is a
thing that occurred at a moment.

## 2. Events are not conditions

This is the distinction that matters:

| Condition | Event |
|---|---|
| "the door is open" | "the button was pressed" |
| true or false right now | happened once, at a moment |
| stays true until something changes | gone as soon as it is over |

So an event rule looks like this:

    WHEN the button is PRESSED
    AND the door is OPEN
    → the cat jumps

Notice both parts. The event **fired**, and the condition was **true**. Both must
hold.

## 3. The trap

Here is the trap that this module exists to teach:

> The button was pressed, so the cat jumps.

But what if the door was shut? The event happened — and the condition was false.
So the rule does **nothing**.

That feels wrong the first time. It is right. A press is not a promise that the
rest of the rule is satisfied.

## 4. Where you have already seen this

The soundboard. "Click a button, hear a note." That is an event rule:

    WHEN the button is CLICKED → play a sound

In module 6 of the old order you would have met that as HTML and JavaScript. Now
you meet it as an idea, which is the right order.

## Try it

**When It Happens** challenge: three states of the world. Pressed and open,
pressed and shut, and never pressed. Only one rule gets all three right.

Then build your own noisy buttons in **Silly Sound Machine**.
`,
  diagram: {
    title: 'Event + condition',
    nodes: [
      { id: 'ev', label: 'Event: button pressed' },
      { id: 'co', label: 'Condition: door open?' },
      { id: 'ac', label: 'Action: cat jumps' },
    ],
    edges: [
      { from: 'ev', to: 'ac', label: 'and' },
      { from: 'co', to: 'ac', label: 'and' },
    ],
  },
  videoUrl: null,
  videoPath: null,
  starter: unplugged('No editor needed — this one is a puzzle'),
};

const challengeEvents: ChallengeSeed = {
  id: 'chl_when_it_happens',
  slug: 'when-it-happens',
  title: 'When It Happens',
  summary: 'A press is not enough. Three worlds, one rule.',
  tier: 'both',
  ord: 7,
  kind: 'ruleworld',
  instructionsMd: `The cat jumps **only** when the button is pressed **and** the door is open.

Three worlds:

- pressed + door open → cat **jumping**
- pressed + door shut → cat stays on the mat
- not pressed + door open → cat stays on the mat`,
  starterFiles: noFiles,
  hints: [
    'A rule that only checks the button will jump even when the door is shut.',
    'A rule that only checks the door will jump even when nobody pressed.',
    'You need the button AND the door in the same WHEN.',
  ],
  checks: [],
  puzzle: eventPuzzle,
};

/* ------------------------------------------------------------------ */
/* M7 — Again and Again (loops)                                        */
/* ------------------------------------------------------------------ */

const loopPuzzle: RWPuzzle = {
  kind: 'ruleworld',
  intro:
    'Each Try it press is one turn. The cat needs to reach exactly 3 steps. Not 2, not 4.',
  goal: 'The cat has taken exactly 3 steps.',
  things: [{ id: 'cat', emoji: '🐱', label: 'Cat' }],
  worlds: [
    {
      id: 'w_start',
      label: 'Start line',
      state: { cat: { steps: 0 } },
      goalWhen: [{ thing: 'cat', prop: 'steps', value: 3 }],
    },
  ],
  ticks: 3,
  palette: [
    {
      id: 'r_two',
      text: 'EVERY TURN → the cat takes TWO steps',
      then: [{ thing: 'cat', prop: 'steps', add: 2 }],
    },
    {
      id: 'r_one',
      text: 'EVERY TURN → the cat takes ONE step',
      then: [{ thing: 'cat', prop: 'steps', add: 1 }],
    },
    {
      id: 'r_none',
      text: 'EVERY TURN → the cat takes NO steps',
      then: [{ thing: 'cat', prop: 'steps', add: 0 }],
    },
  ],
  answer: ['r_one'],
};

const lessonLoops: LessonSeed = {
  id: 'lsn_again_and_again',
  slug: 'again-and-again',
  title: 'Again and Again',
  summary: 'A loop runs its steps once per turn. Three turns, three steps — count them yourself.',
  tier: 'both',
  ord: 7,
  kind: 'unplugged',
  contentMd: `# Again and Again

The cat needs to walk to the bowl. It is nine steps away. You could write:

    take a step
    take a step
    take a step
    take a step
    take a step
    take a step
    take a step
    take a step
    take a step

Nine cards. Boring. And if the bowl moves, you have to rewrite all of them.

## 1. Say it once

Instead:

    REPEAT 9 TIMES:
        take a step

That is a **loop**. It means: do the thing inside, then do it again, and again,
until you have done it 9 times.

## 2. Count on your fingers

Here is the mistake everyone makes. Read this carefully:

    REPEAT 3 TIMES:
        take a step

How many steps? Not four. **Three.** One, two, three. The loop body runs exactly
as many times as the number says.

The mistake happens because in English "repeat" sounds like "do it again on top
of what you already did". In code it does not. The number is the total count.

**Test yourself:** count out loud, and hold up one finger per turn. If you run
out of fingers before the last turn, you are not looping — you are guessing.

## 3. Watch the counter

In the challenge, the world shows a step counter. Press **Try it** and watch the
number change. The counter is not decoration — it is how you check your own
thinking.

If the counter says 4 and you wanted 3, you did not fail. You found a bug. That
is the job.

## 4. Loops with two steps inside

    REPEAT 2 TIMES:
        take a step
        turn around

Four actions, two turns. Everything inside the loop repeats **together**, in
order. They do not each repeat separately.

## Try it

**Again and Again** challenge: the cat must land on exactly 3. You get one rule
and three turns. Choose the size of each step.

Then build your own beat in **Beat Machine**.
`,
  diagram: {
    title: 'A counted loop',
    steps: [
      'Set counter to 0',
      'Is counter less than 3?',
      'Do the body, add 1 to counter',
      'Go back and check again',
    ],
  },
  videoUrl: null,
  videoPath: null,
  starter: unplugged('No editor needed — this one is a puzzle'),
};

const challengeLoops: ChallengeSeed = {
  id: 'chl_again_and_again',
  slug: 'again-and-again',
  title: 'Again and Again',
  summary: 'Three turns. Land on exactly 3 steps.',
  tier: 'both',
  ord: 8,
  kind: 'ruleworld',
  instructionsMd: `You get **three turns**. Each turn, your rule runs once.

The cat must end on exactly **3 steps**.

Too few and it does not reach the bowl. Too many and it walks past it.`,
  starterFiles: noFiles,
  hints: [
    'Three turns, and you need three steps in total.',
    'If each turn takes 1 step, how many after three turns?',
    'Count the counter, not the cat.',
  ],
  checks: [],
  puzzle: loopPuzzle,
};

/* ------------------------------------------------------------------ */
/* M8 — Remembering Things (variables)                                 */
/* ------------------------------------------------------------------ */

const varPuzzle: RWPuzzle = {
  kind: 'ruleworld',
  intro:
    'The cat eats once, and the score goes up once. A flag remembers that it already ate.',
  goal: 'Cat at the bowl scores 1 and remembers it ate. Cat away scores 0.',
  things: [
    { id: 'cat', emoji: '🐱', label: 'Cat' },
    { id: 'score', emoji: '⭐', label: 'Score' },
  ],
  worlds: [
    {
      id: 'w_hungry',
      label: 'Cat at the bowl',
      state: { cat: { place: 'at the bowl', hasEaten: 'no' }, score: { points: 0 } },
      goalWhen: [
        { thing: 'score', prop: 'points', value: 1 },
        { thing: 'cat', prop: 'hasEaten', value: 'yes' },
      ],
    },
    {
      id: 'w_away',
      label: 'Cat far away',
      state: { cat: { place: 'far away', hasEaten: 'no' }, score: { points: 0 } },
      goalWhen: [{ thing: 'score', prop: 'points', value: 0 }],
    },
  ],
  ticks: 3,
  palette: [
    {
      id: 'r_always',
      text: 'WHEN the cat has NOT eaten → score +1',
      when: [{ thing: 'cat', prop: 'hasEaten', value: 'no' }],
      then: [{ thing: 'score', prop: 'points', add: 1 }],
    },
    {
      id: 'r_eat',
      text: 'WHEN the cat is AT THE BOWL and has NOT eaten → score +1 and mark it eaten',
      when: [
        { thing: 'cat', prop: 'place', value: 'at the bowl' },
        { thing: 'cat', prop: 'hasEaten', value: 'no' },
      ],
      then: [
        { thing: 'score', prop: 'points', add: 1 },
        { thing: 'cat', prop: 'hasEaten', set: 'yes' },
      ],
    },
    {
      id: 'r_flag',
      text: 'WHEN the cat is AT THE BOWL → mark it eaten',
      when: [{ thing: 'cat', prop: 'place', value: 'at the bowl' }],
      then: [{ thing: 'cat', prop: 'hasEaten', set: 'yes' }],
    },
  ],
  answer: ['r_eat'],
};

const lessonVariables: LessonSeed = {
  id: 'lsn_remembering_things',
  slug: 'remembering-things',
  title: 'Remembering Things',
  summary: 'A variable is a labelled box the program can look at later. Some boxes hold a number, some hold true or false.',
  tier: 'both',
  ord: 8,
  kind: 'unplugged',
  contentMd: `# Remembering Things

So far every rule looked at the world. But programs also need to **remember**.

## 1. A labelled box

Imagine a box with a label on it:

    [ score: 0 ]

That is a **variable**. It is a name, a value, and it lives in the program's
memory. You can look inside it, and you can change what is in it.

    score becomes score + 1

Read that carefully. It says: look in the box, add one to what you find, put the
answer back in the same box.

If the box held 0, it now holds 1. Next time, 2. Next time, 3.

## 2. True or false boxes

Some boxes do not hold numbers. They hold **true** or **false**.

    [ hasEaten: false ]

This is called a **boolean** (say it: BOO-lee-un), after a mathematician called
George Boole. A boolean variable is just a condition you can remember.

Why is that useful? Because it lets you avoid doing something twice:

    WHEN the cat is AT THE BOWL and hasEaten is FALSE
    → score + 1
    → hasEaten becomes TRUE

Second turn: the cat is still at the bowl, but hasEaten is now TRUE, so the rule
does not fire. The score stays at 1. Perfect.

## 3. Watch the boxes

In the challenge, the world shows the score and the "has eaten?" flag next to
the cat. Press **Try it** three times and watch them change.

You will see something important: a rule that changes a variable usually does
not change the world. The cat does not move. Only the memory changes.

## 4. When a variable is wrong

The classic bug: the score goes up every turn instead of once. That happens when
the rule forgets to check the flag — or checks a *different* flag.

That is a real bug, in real programs, today. You are about to find it on
purpose.

## Try it

**Remembering Things** challenge: two rooms, a score and a flag. One rule gets
both rooms right.

Then build your own bubble game in **Pop the Bubbles**.
`,
  diagram: {
    title: 'A variable box',
    nodes: [
      { id: 'name', label: 'name: score' },
      { id: 'val', label: 'value: 0' },
      { id: 'chg', label: 'score + 1 → 1' },
    ],
    edges: [
      { from: 'name', to: 'val' },
      { from: 'val', to: 'chg' },
    ],
  },
  videoUrl: null,
  videoPath: null,
  starter: unplugged('No editor needed — this one is a puzzle'),
};

const challengeVariables: ChallengeSeed = {
  id: 'chl_remembering_things',
  slug: 'remembering-things',
  title: 'Remembering Things',
  summary: 'The cat eats once. The score goes up once. A flag makes sure of it.',
  tier: 'both',
  ord: 9,
  kind: 'ruleworld',
  instructionsMd: `The cat at the bowl should score **1** and remember that it ate.

The cat far away should score **0** — it never reaches the bowl.

Watch out for the rule that scores without checking where the cat is.`,
  starterFiles: noFiles,
  hints: [
    'A rule that only checks "has not eaten" will score even when the cat is far away.',
    'You need to check two things at once: where the cat is, and whether it has eaten.',
    'Set the flag in the same rule that adds the point.',
  ],
  checks: [],
  puzzle: varPuzzle,
};

/* ------------------------------------------------------------------ */
/* M9 — bridge to real code                                            */
/* ------------------------------------------------------------------ */

const challengePredict: ChallengeSeed = {
  id: 'chl_predict_the_output',
  slug: 'predict-the-output',
  title: 'Predict the Output',
  summary: 'Real JavaScript. Same rule you already know. What does it print?',
  tier: 'both',
  ord: 10,
  kind: 'choice',
  instructionsMd: `This is real JavaScript. It says exactly what your **Both at Once** rule said:

- the door is open
- the sun is **not** shining

Read it carefully, then predict what it prints. Do not run it — predict first.`,
  starterFiles: noFiles,
  hints: [
    'AND means both sides must be true.',
    'sunny is false, so (doorOpen AND sunny) is false.',
    'When the condition is false, which branch runs?',
  ],
  checks: [],
  puzzle: {
    kind: 'choice',
    prompt: 'What does this program print?',
    language: 'javascript',
    code: `const doorOpen = true;
const sunny = false;

if (doorOpen && sunny) {
  console.log("cat goes outside");
} else {
  console.log("cat stays in");
}`,
    options: [
      { id: 'a', text: 'cat goes outside', correct: false },
      { id: 'b', text: 'cat stays in', correct: true },
      { id: 'c', text: 'both lines print', correct: false },
      { id: 'd', text: 'nothing at all', correct: false },
    ],
    explain:
      'doorOpen is true but sunny is false, so the AND is false. A false condition means the if-body is skipped and the else-body runs: "cat stays in". Only one branch ever runs.',
  },
};

/* ------------------------------------------------------------------ */
/* Exports                                                             */
/* ------------------------------------------------------------------ */

export const LOGIC_LESSONS: LessonSeed[] = [
  lessonTruth,
  lessonWhenThen,
  lessonOtherwise,
  lessonAndOrNot,
  lessonSequence,
  lessonEvents,
  lessonLoops,
  lessonVariables,
];

export const LOGIC_CHALLENGES: ChallengeSeed[] = [
  challengeTruth,
  challengeWhenThen,
  challengeOtherwise,
  challengeAnd,
  challengeOr,
  challengeSequence,
  challengeEvents,
  challengeLoops,
  challengeVariables,
  challengePredict,
];
