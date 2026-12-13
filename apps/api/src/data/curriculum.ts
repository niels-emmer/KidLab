/**
 * Seed curriculum for KidLab.
 *
 * Stage 1 (ord 1-8) lives in ./logic-curriculum.ts: logic before syntax.
 * Stage 2 (ord 9-14) is the original six projects/games/AI modules.
 *
 * Each module has:
 *  - rich markdown lesson content
 *  - a REAL, working starter project (html/css/js) — or a puzzle
 *  - at least one challenge with deterministic server-side checks
 *
 * The bug-hunt module intentionally ships three broken mini-apps whose checks
 * FAIL until the learner fixes the bug.
 *
 * NOTE: all starter code is plain strings. Avoid backticks and `${}` inside
 * them so they survive the TS template literals below.
 */

import { LOGIC_CHALLENGES, LOGIC_LESSONS } from './logic-curriculum';
import { STAGE0_CHALLENGES, STAGE0_LESSONS } from './precode-curriculum';
import { HTMLLAB_CHALLENGES, HTMLLAB_LESSONS } from './htmllab-curriculum';
import { LESSON_CONCEPTS, type LessonConcept } from './lesson-concepts';
import type { Puzzle } from '../lib/ruleworld';

export interface StarterFiles {
  html: string;
  css: string;
  js: string;
}

export type LessonKind = 'code' | 'unplugged';
export type ChallengeKind = 'code' | 'ruleworld' | 'choice' | 'turtle' | 'builder' | 'sequence' | 'htmllab';

export type CheckType = 'includes' | 'notIncludes' | 'regex' | 'jsEval' | 'custom';

export interface CheckSeed {
  id: string;
  label: string;
  type: CheckType;
  /** Which file to inspect. Defaults to 'all' (html+css+js concatenated). */
  file?: 'html' | 'css' | 'js' | 'all';
  /** includes / notIncludes / custom arg */
  value?: string;
  /** regex */
  pattern?: string;
  flags?: string;
  /** jsEval body: receives { html, css, js } in scope, must return boolean */
  code?: string;
  /** custom checker id */
  checker?: 'defines-function' | 'html-has-element' | 'all-files-present';
  hint?: string;
}

export interface LessonSeed {
  id: string;
  slug: string;
  title: string;
  summary: string;
  tier: 'explorer' | 'builder' | 'both';
  ord: number;
  contentMd: string;
  diagram: Record<string, unknown> | null;
  videoUrl: string | null;
  videoPath: string | null;
  starter: { title: string; files: StarterFiles };
  /** 'unplugged' hides the editor and starter project entirely. */
  kind?: LessonKind;
  /**
   * Challenge slugs that continue this lesson. The first is the primary
   * "Go to Play" target; the rest are secondary missions. Empty means the
   * lesson falls back to the general Play list. Every slug must exist in
   * CHALLENGE_SEEDS — `lib/contentLinks.ts` enforces it at seed time and in CI.
   */
  challengeSlugs?: string[];
  /**
   * KidLab 2.1 "A closer look": a short concept paragraph plus an examples
   * table, authored per lesson in `data/lesson-concepts.ts`. The seed writes it
   * to `lessons.concept`; the page renders it under "The big idea".
   */
  concept?: LessonConcept;
}

export interface ChallengeSeed {
  id: string;
  slug: string;
  title: string;
  summary: string;
  tier: 'explorer' | 'builder' | 'both';
  ord: number;
  instructionsMd: string;
  starterFiles: StarterFiles;
  hints: string[];
  checks: CheckSeed[];
  /** Defaults to 'code' (the editor + preview flow). */
  kind?: ChallengeKind;
  /** Required for 'ruleworld' and 'choice'; ignored for 'code'. */
  puzzle?: Puzzle;
}

const catWeatherFiles: StarterFiles = {
  html: `<h1>Cat and the Weather</h1>

<p id="world">The cat is inside.</p>

<button id="sunny">Sunny</button>
<button id="cloudy">Cloudy</button>`,
  css: `/* Nothing to learn here yet. This only makes the page readable. */
body {
  max-width: 34rem;
  margin: 3rem auto;
  padding: 0 1rem;
  font-family: system-ui, sans-serif;
  line-height: 1.5;
}
button {
  margin-right: .5rem;
  padding: .6rem 1.1rem;
  border-radius: .6rem;
  font-size: 1.1rem;
}
#world {
  min-height: 2.2rem;
  font-size: 1.3rem;
  font-weight: 700;
}`,
  js: `// The rule you already know, written in real JavaScript.
const world = document.getElementById('world');

function showWeather(weather) {
  if (weather === 'sunny') {
    world.textContent = 'The sun is shining. The cat goes outside.';
  } else {
    world.textContent = 'It is cloudy. The cat stays inside.';
  }
}

// WHEN the sunny button is clicked -> show sunny weather
document.getElementById('sunny').addEventListener('click', function () {
  showWeather('sunny');
});

// WHEN the cloudy button is clicked -> show cloudy weather
document.getElementById('cloudy').addEventListener('click', function () {
  showWeather('cloudy');
});`,
};

/* ------------------------------------------------------------------ */
/* Lesson 9 — Your First Screen                                        */
/* ------------------------------------------------------------------ */

const lesson1: LessonSeed = {
  id: 'lsn_how_apps_work',
  slug: 'how-apps-work',
  title: 'Your First Screen',
  summary: 'The rule you already know, written in real JavaScript — then the tags that put a button on a page.',
  tier: 'both',
  ord: 9,
  contentMd: `# Your First Screen

You have written rules like this one:

    WHEN the sun is shining    -> the cat goes outside
    WHEN the sun is not shining -> the cat stays inside

That is already a program. It is just written in English.

This module writes **exactly the same rule** in JavaScript, then puts two
buttons on a page so you can press them and watch it happen.

Nothing new happens here. Only the spelling changes.

## 1. The same rule, in JavaScript

    const world = document.getElementById('world');

    function showWeather(weather) {
      if (weather === 'sunny') {
        world.textContent = 'The sun is shining. The cat goes outside.';
      } else {
        world.textContent = 'It is cloudy. The cat stays inside.';
      }
    }

Read the middle out loud:

- IF the weather is sunny
- THEN the page says the cat goes outside
- ELSE the page says the cat stays inside

That is if / else. You met it as "otherwise" in an earlier module. This is the
same idea wearing
different clothes.

## 2. What the punctuation is for

The punctuation is not decoration and it is not there to be annoying. Every mark
has one job:

- 'world' — the quotes mean *this is a name*. The computer should look it up,
  not try to run it.
- (weather) — the parentheses hold the **input** to a function.
- { } — the braces hold the steps that belong together.
- ; — the full stop at the end of a sentence.
- === — "is exactly equal to". There are three equals signs so the computer
  never confuses it with the single = that means "put this in the box".

If you can point at each mark and say what it does, you can read almost any
small program.

## 3. A page is made of named pieces

A web page is a list of pieces. Each piece is a **tag**:

    <h1>Cat and the Weather</h1>
    <p id="world">The cat is inside.</p>
    <button id="sunny">Sunny</button>

- h1 — a big heading.
- p — a paragraph.
- button — a button.

An **id** is a name tag. id="world" means: this piece is called world, and
document.getElementById('world') will find it. That is the only reason the id
exists — so the JavaScript has something to grab hold of.

Notice that tags cannot do logic. They only say what things *are*.

## 4. When it is clicked

One more idea and the page comes alive:

    document.getElementById('sunny').addEventListener('click', function () {
      showWeather('sunny');
    });

Read it: *find the thing called sunny; when it is clicked, run showWeather and
tell it the weather is sunny.*

That is the event rule from module 6: WHEN clicked THEN do something.

## 5. What we are not doing yet

CSS — the styling language — is not part of this module. It changes how things
**look**. It never changes what they **do**.

There is a little CSS in the starter's third tab so the page does not look like
a 1990s spreadsheet. You can ignore all of it.

## Try This Now

1. Press **Sunny**. Press **Cloudy**. Watch the sentence change.
2. In the JavaScript, change the cloudy sentence to "It is grey. The cat stays
   inside." and run it again.
3. When that feels easy, take the **Add a Rain Button** challenge: a third
   button, and a third case your rule has to handle.

Then make it your own in **Cat and the Weather**.

## Remember

- Same rule, new spelling: if / else.
- Tags say what a thing **is**. An id gives it a **name**.
- addEventListener('click', ...) means WHEN clicked.
- Every punctuation mark has a job. Point at it and say what it does.
`,
  diagram: {
    kind: 'flow',
    nodes: [
      { id: 'click', label: 'WHEN clicked' },
      { id: 'rule', label: 'if / else' },
      { id: 'screen', label: 'div#world\nsentence changes' },
    ],
    edges: [
      { from: 'click', to: 'rule' },
      { from: 'rule', to: 'screen' },
    ],
  },
  videoUrl: null,
  videoPath: null,
  starter: { title: 'Cat and the Weather', files: catWeatherFiles },
};

const challenge1: ChallengeSeed = {
  id: 'chg_add_a_rain_button',
  slug: 'add-a-rain-button',
  title: 'Add a Rain Button',
  summary: 'A third button, a third branch. Two branches are no longer enough.',
  tier: 'both',
  ord: 11,
  instructionsMd: `# Add a Rain Button

The page has two buttons: **Sunny** and **Cloudy**. Add a third one for rain.

Your job:

1. Add a **button** in the HTML. Give it the id **rain** and the label "Rain".
2. **Wire it up** in the JavaScript, the same way the other two are wired up.
3. Add a **third branch**: when it is raining, the page should say it is raining
   and the cat stays inside.

Step 3 is the interesting one. Two branches cannot cover three weathers.

When you are done, all three buttons should change the sentence on the page.`,
  starterFiles: catWeatherFiles,
  hints: [
    'Copy the cloudy button line in the HTML and change both the id and the label.',
    'Copy the cloudy addEventListener block in the JavaScript and change cloudy to rain.',
    'Inside showWeather you need something between the if and the else. It looks like: else if (weather === ...).',
    'The rain sentence should contain the word raining.',
  ],
  checks: [
    {
      id: 'rain-button',
      label: 'There is a button named rain',
      type: 'regex',
      file: 'html',
      pattern: 'id\\s*=\\s*["\']rain["\']',
      flags: 'i',
      hint: 'Add id="rain" to your new button.',
    },
    {
      id: 'rain-wired',
      label: 'The rain button is wired up in JavaScript',
      type: 'regex',
      file: 'js',
      pattern: 'getElementById\\s*\\(\\s*["\']rain["\']\\s*\\)',
      flags: 'i',
      hint: "Add document.getElementById('rain').addEventListener('click', ...) in the JavaScript.",
    },
    {
      id: 'rain-branch',
      label: 'There is a third branch (else if)',
      type: 'regex',
      file: 'js',
      pattern: 'else\\s+if',
      hint: 'Add else if (weather === ...) between the if and the else.',
    },
    {
      id: 'rain-text',
      label: 'The raining sentence says it is raining',
      type: 'regex',
      file: 'js',
      pattern: 'raining',
      flags: 'i',
      hint: 'Set world.textContent to a sentence containing the word raining.',
    },
    {
      id: 'keeps-function',
      label: 'showWeather still exists',
      type: 'custom',
      file: 'js',
      checker: 'defines-function',
      value: 'showWeather',
      hint: 'Do not delete showWeather(). Add a branch inside it instead.',
    },
  ],
};

/* ------------------------------------------------------------------ */
/* Lesson 2 — Game Loop & Physics                                      */
/* ------------------------------------------------------------------ */

const breakoutFiles: StarterFiles = {
  html: `<!doctype html>
<html>
<head><meta charset="utf-8"><title>Bounce</title></head>
<body>
  <canvas id="game" width="480" height="320"></canvas>
  <p class="hint">Move with ← → or your mouse. Don't drop the ball!</p>
</body>
</html>`,
  css: `body { margin: 0; background: #0d1b2a; color: #cfe3ff; font-family: system-ui, sans-serif; text-align: center; }
canvas { display: block; margin: 24px auto 8px; background: #10243a; border-radius: 12px; }
.hint { opacity: .7; }`,
  js: `const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// Tweak these constants to change how the game feels.
const BALL_SPEED = 4;
const PADDLE_SPEED = 7;
const PADDLE_W = 90;
const PADDLE_H = 12;
const BRICK_ROWS = 4;
const BRICK_COLS = 8;

const paddle = { x: canvas.width / 2 - PADDLE_W / 2, y: canvas.height - 30 };
const ball = { x: canvas.width / 2, y: canvas.height / 2, vx: BALL_SPEED, vy: -BALL_SPEED, r: 7 };

const bricks = [];
for (let row = 0; row < BRICK_ROWS; row++) {
  for (let col = 0; col < BRICK_COLS; col++) {
    bricks.push({ x: 20 + col * 56, y: 30 + row * 24, w: 48, h: 18, alive: true });
  }
}

let left = false;
let right = false;
document.addEventListener('keydown', function (e) {
  if (e.key === 'ArrowLeft') left = true;
  if (e.key === 'ArrowRight') right = true;
});
document.addEventListener('keyup', function (e) {
  if (e.key === 'ArrowLeft') left = false;
  if (e.key === 'ArrowRight') right = false;
});
canvas.addEventListener('mousemove', function (e) {
  const rect = canvas.getBoundingClientRect();
  paddle.x = e.clientX - rect.left - PADDLE_W / 2;
});

function update() {
  if (left) paddle.x -= PADDLE_SPEED;
  if (right) paddle.x += PADDLE_SPEED;
  paddle.x = Math.max(0, Math.min(canvas.width - PADDLE_W, paddle.x));

  ball.x += ball.vx;
  ball.y += ball.vy;

  if (ball.x < ball.r || ball.x > canvas.width - ball.r) ball.vx *= -1;
  if (ball.y < ball.r) ball.vy *= -1;

  // Paddle collision
  if (ball.y + ball.r > paddle.y && ball.x > paddle.x && ball.x < paddle.x + PADDLE_W && ball.vy > 0) {
    ball.vy = -Math.abs(ball.vy);
  }

  // Brick collision
  bricks.forEach(function (b) {
    if (!b.alive) return;
    if (ball.x > b.x && ball.x < b.x + b.w && ball.y - ball.r < b.y + b.h && ball.y + ball.r > b.y) {
      b.alive = false;
      ball.vy *= -1;
    }
  });

  // Missed the paddle: reset
  if (ball.y > canvas.height) {
    ball.x = canvas.width / 2;
    ball.y = canvas.height / 2;
    ball.vx = BALL_SPEED;
    ball.vy = -BALL_SPEED;
  }
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#7ee787';
  bricks.forEach(function (b) {
    if (b.alive) ctx.fillRect(b.x, b.y, b.w, b.h);
  });
  ctx.fillStyle = '#58a6ff';
  ctx.fillRect(paddle.x, paddle.y, PADDLE_W, PADDLE_H);
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd166';
  ctx.fill();
}

function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}
loop();`,
};

const lesson2: LessonSeed = {
  id: 'lsn_game_loop',
  slug: 'game-loop-physics',
  title: 'Your First Game',
  summary: 'Loop, variables, events and AND — everything you already know, running sixty times a second.',
  tier: 'both',
  ord: 10,
  contentMd: `# Your First Game

Everything in this module you already know. That is not a trick; it is the whole
point. A game is four ideas from earlier modules, running about sixty times a
second.

## 1. A game is a loop

You met loops in module 7:

    REPEAT 3 TIMES:
        take a step

A game is the same idea with no number at the end:

    REPEAT FOREVER:
        move everything
        paint everything

In JavaScript, "forever" is written like this:

    function loop() {
      update();
      draw();
      requestAnimationFrame(loop);
    }
    loop();

requestAnimationFrame asks the browser: call me again just before you paint the
next picture. Roughly sixty times a second.

## 2. Positions are variables

In module 8 a variable was a labelled box. A position is just two boxes:

    ball.x
    ball.y

A canvas counts from its top-left corner. x grows to the right. y grows
**downward**. That surprises almost everyone the first time: down is bigger.

## 3. Velocity is "score = score + 1", for position

In module 8 you wrote score = score + 1. That is a variable changing itself.
Velocity is exactly the same move, for a position:

    ball.x = ball.x + ball.vx;
    ball.y = ball.y + ball.vy;

vx means "how much x changes each frame". A bigger number is a faster ball.

To bounce, flip the sign: vx = -vx. That is not a new idea either — it is
"change one variable", which you have already done.

## 4. Collision is an AND

In module 4 you learned AND: both things have to be true.

"Did the ball hit the paddle?" is an AND question. Is the ball low enough? AND is
it between the paddle's left edge and its right edge?

    if (ball.y > paddle.y &&
        ball.x > paddle.x &&
        ball.x < paddle.x + PADDLE_W) {
      ball.vy = -Math.abs(ball.vy);
    }

Read it as a sentence, not as symbols: "if the ball is past the paddle's top,
and also to the right of its left edge, and also left of its right edge — then
bounce."

Every && is just the word "and", written with two keys because one key was
already taken.

## 5. A key press is an event

Module 6: WHEN something happens THEN do something. Holding an arrow key is the
same shape; it just fires many times a second while the key is down.

## Predict, then run

Before you press Run, look at the starter and answer these out loud:

1. Which way does the ball move first — up or down?
2. The ball starts near the top. When it reaches a brick, what happens to vy?
3. What happens if the paddle misses?

Now run it and check your guesses. Being wrong is useful here: it tells you
exactly which line to read again.

## Tuning is design

The constants at the top of the starter are the *feel* of the game:

- BALL_SPEED — how frantic it is
- PADDLE_SPEED — how forgiving the controls are
- BRICK_ROWS and BRICK_COLS — how long a round lasts

Change one, run it, look. That is most of a game designer's job.

## Try This Now

1. Run the game. Move the paddle with the arrow keys.
2. Change BALL_SPEED to 2 (calm), then to 7 (chaos).
3. Change BRICK_ROWS to 2 and clear the board faster.

Then take on **Count Your Bounces**.

Then make it your own in **Breakout Mini-Game**.

## Remember

- A game is REPEAT FOREVER: update, draw, again.
- A position and a velocity are variables.
- A collision is an AND condition.
- Run it, then read the line that surprised you.
`,
  diagram: {
    title: 'One frame',
    steps: ['Move things (update)', 'Paint things (draw)', 'Ask for the next frame'],
  },
  videoUrl: null,
  videoPath: null,
  starter: { title: 'Breakout Mini-Game', files: breakoutFiles },
};

const challenge2: ChallengeSeed = {
  id: 'chg_score_counter',
  slug: 'count-your-bounces',
  title: 'Count Your Bounces',
  summary: 'Add a live score that goes up every time the ball smashes a brick.',
  tier: 'both',
  ord: 12,
  instructionsMd: `# Count Your Bounces

Right now bricks disappear, but nothing is counted. Add a **scoreboard**.

1. In the HTML, add an element with id="score" that starts at 0.
2. In the JavaScript, create a score variable.
3. Add 1 to the score every time a brick is hit.
4. Write the score into the scoreboard element so the number actually changes on
   the page.

Steps 2 and 3 are the variable you built in module 8. Step 4 is the id from
module 9: the page needs a name tag, and the JavaScript needs to find it.`,
  starterFiles: breakoutFiles,
  hints: [
    'In the HTML, add: <p>Score: <span id="score">0</span></p>',
    'Create let score = 0; near the top of the JavaScript.',
    'Inside the brick collision block, add score += 1;',
    'Then update the element: document.getElementById("score").textContent = score;',
  ],
  checks: [
    {
      id: 'score-element',
      label: 'The page has a #score element',
      type: 'regex',
      file: 'html',
      pattern: 'id\\s*=\\s*["\']score["\']',
      hint: 'Add an element with id="score".',
    },
    {
      id: 'score-variable',
      label: 'A score variable exists',
      type: 'regex',
      file: 'js',
      pattern: '(let|const|var)\\s+score\\b',
      hint: 'Create a score variable near the top of the JS.',
    },
    {
      id: 'score-increment',
      label: 'The score goes up when a brick is hit',
      type: 'regex',
      file: 'js',
      pattern: 'score\\s*(\\+=\\s*1|=\\s*score\\s*\\+\\s*1)',
      hint: 'Add score += 1; (or score = score + 1;) inside the brick collision block.',
    },
    {
      id: 'score-shown',
      label: 'The score is written onto the page',
      type: 'regex',
      file: 'js',
      pattern: 'getElementById\\(\\s*["\']score["\']\\s*\\)',
      hint: 'Update document.getElementById("score").textContent = score; so the number is visible.',
    },
  ],
};

/* ------------------------------------------------------------------ */
/* Lesson 3 — Debugging: three kinds of wrong                            */
/* ------------------------------------------------------------------ */

const bugHuntDashboard: StarterFiles = {
  html: `<h1>🐛 Bug Hunt</h1>
<p>Three tiny apps are broken on purpose. Open each challenge, read the clue, and fix it.</p>
<ol>
  <li><strong>The Fair Judge</strong> — the wrong operator</li>
  <li><strong>The Greedy Branch</strong> — the wrong order</li>
  <li><strong>The Missing Element</strong> — the wrong name</li>
</ol>
<p>Tip: the console tab shows errors. Real bugs tell you where they are.</p>`,
  css: `body {
  max-width: 34rem;
  margin: 3rem auto;
  padding: 0 1rem;
  font-family: system-ui, sans-serif;
  line-height: 1.6;
}
ol { line-height: 2; }`,
  js: `// This dashboard is only a menu. The real debugging happens in the challenges.
console.log('Pick a bug hunt challenge to begin.');`,
};

const lesson3: LessonSeed = {
  id: 'lsn_logic_debug',
  slug: 'logic-state-debugging',
  title: 'Debugging: Three Kinds of Wrong',
  summary: 'A bug is the gap between what you meant and what you wrote. Learn to spot the three shapes it takes.',
  tier: 'both',
  ord: 11,
  contentMd: `# Debugging: Three Kinds of Wrong

A bug is not you being bad at this. A bug is the gap between what you **meant**
and what you **wrote**. Debugging is the skill of closing that gap.

You cannot see your own meaning. You can only see your code. So you compare the
two, out loud.

## 1. Change one thing at a time

The most useful habit in this whole course:

> Change one thing. Run it. Look.

If you change three things and it works, you do not know which one fixed it. If
you change three things and it breaks worse, you do not know which one broke it.

## 2. First match wins

You already know if / else if / else from module 9. Here is the rule that
surprises almost everyone:

> The computer checks the branches **from the top down**, and the **first** one
> that is true wins. It never looks at the rest.

    if (score >= 1) {
      rank = 'Beginner';
    } else if (score >= 10) {
      rank = 'Expert';
    }

With a score of 12, ask yourself: is "the score is at least 1" true? Yes. So the
first branch wins and the computer stops. "Expert" is never reached.

The fix is to put the **pickiest** condition first:

    if (score >= 10) {
      rank = 'Expert';
    } else if (score >= 1) {
      rank = 'Beginner';
    }

The sign >= just means "at least". It is not a new idea, only a new symbol.

## 3. Reading a console error

A thrown error is a gift, not a punishment. It tells you three things:

1. **What kind** — a ReferenceError, a TypeError.
2. **What it says** — for example, "Cannot read properties of null (reading 'textContent')".
3. **Where** — a file and a line number.

That message means: you asked the page for an element and got **null** instead.
Remember module 9: an id is a name tag. Null here almost always means the name
in getElementById does not match the name in the HTML. One letter is enough to
break it.

## 4. Three kinds of wrong

The three bug hunts are one of each:

| Bug | Kind of wrong | What to compare |
|---|---|---|
| The Fair Judge | the wrong operator | = versus === |
| The Greedy Branch | the wrong order | which branch comes first |
| The Missing Element | the wrong name | the id in the JavaScript versus the id in the HTML |

That covers most of the bugs you will ever meet. When something is broken, ask
yourself which of those three it is. You will be right more often than you
expect.

## 5. The debugging loop

1. Make it happen again.
2. Say the expected and the actual out loud.
3. Find the smallest line that could cause the gap.
4. Change one thing.
5. Run it again.

## Try This Now

Try **Bug 1 — The Fair Judge**, **Bug 2 — The Greedy Branch**, and **Bug 3 — The Missing Element**. Each one ships broken on purpose. Read the
clue, run it, and fix it. When every check is green, you have debugged for real.

Then make it your own in **Bug Hunt Dashboard**.

## Remember

- A bug is a gap between what you meant and what you wrote.
- The first true branch wins, from the top down.
- null from getElementById means the name did not match.
- Change one thing at a time.
`,
  diagram: {
    title: 'The debugging loop',
    steps: [
      'Reproduce it',
      'Expected vs actual',
      'Narrow it down',
      'Change one thing',
      'Run it again',
    ],
  },
  videoUrl: null,
  videoPath: null,
  starter: { title: 'Bug Hunt Dashboard', files: bugHuntDashboard },
};

const bug1: ChallengeSeed = {
  id: 'chg_bug_fair_judge',
  slug: 'bug-hunt-1-fair-judge',
  title: 'Bug 1 — The Fair Judge',
  summary: 'It always says you win. One character is in the wrong place.',
  tier: 'both',
  ord: 13,
  instructionsMd: `# Bug 1 — The Fair Judge

This app should say "You win!" only when the score is exactly **10**.

But it says "You win!" even when the score is 3.

**Your mission:** find the bug and make the check actually check.

Nothing is spelled wrong and nothing is in the wrong order. Look very closely at
the line that starts with if.`,
  starterFiles: {
    html: `<h1>The Fair Judge</h1>
<p id="result">...</p>`,
    css: `body { font-family: system-ui, sans-serif; text-align: center; margin-top: 4rem; }
#result { font-size: 1.8rem; font-weight: 700; }`,
    js: `let score = 3;
let message = '';

// BUG: this puts 10 into score instead of asking whether score is 10.
if (score = 10) {
  message = 'You win!';
} else {
  message = 'Try again.';
}

document.getElementById('result').textContent = message;`,
  },
  hints: [
    'In JavaScript, one = means "put this in the box". Three === means "is it equal?".',
    'Read if (score = 10) out loud: "if score becomes 10". That is not a question.',
    'Change it to if (score === 10).',
  ],
  checks: [
    {
      id: 'uses-comparison',
      label: 'The code compares with ===',
      type: 'includes',
      file: 'js',
      value: 'score === 10',
      hint: 'Use three equals signs.',
    },
    {
      id: 'no-assignment',
      label: 'The buggy assignment is gone',
      type: 'notIncludes',
      file: 'js',
      value: 'score = 10',
      hint: 'Remove if (score = 10).',
    },
  ],
};

const bug2: ChallengeSeed = {
  id: 'chg_bug_greedy_branch',
  slug: 'bug-hunt-2-greedy-branch',
  title: 'Bug 2 — The Greedy Branch',
  summary: 'One branch swallows every score, so the Expert branch can never run.',
  tier: 'both',
  ord: 14,
  instructionsMd: `# Bug 2 — The Greedy Branch

The score is **12**. The page should say **Expert**.

It says **Beginner**.

**Your mission:** fix the branch order.

Nothing is misspelled. Every branch is correct on its own. The problem is
**which one the computer reaches first**.

Remember: the computer checks from the top down, and the first true branch wins.`,
  starterFiles: {
    html: `<h1>Your Rank</h1>
<p id="rank">...</p>`,
    css: `body { font-family: system-ui, sans-serif; text-align: center; margin-top: 4rem; }
#rank { font-size: 1.8rem; font-weight: 700; }`,
    js: `let score = 12;
let rank = '';

// BUG: the first branch is true for every score, so it always wins.
if (score >= 1) {
  rank = 'Beginner';
} else if (score >= 10) {
  rank = 'Expert';
} else {
  rank = 'Not started';
}

document.getElementById('rank').textContent = rank;`,
  },
  hints: [
    'Which branch does the computer look at first?',
    'Is "score >= 1" true when the score is 12?',
    'Put the pickiest condition first: check >= 10 before >= 1.',
  ],
  checks: [
    {
      id: 'picky-first',
      label: 'The >= 10 branch is checked before the >= 1 branch',
      type: 'jsEval',
      code: `const expert = js.search(/score\\s*>=\\s*10/);
const beginner = js.search(/score\\s*>=\\s*1(?!\\d)/);
return expert !== -1 && beginner !== -1 && expert < beginner;`,
      hint: 'Move the whole if (score >= 10) block above the if (score >= 1) block.',
    },
    {
      id: 'expert-kept',
      label: 'The Expert branch still exists',
      type: 'includes',
      file: 'js',
      value: 'Expert',
      hint: 'Do not delete the Expert branch — move it.',
    },
  ],
};

const bug3: ChallengeSeed = {
  id: 'chg_bug_missing_element',
  slug: 'bug-hunt-3-missing-element',
  title: 'Bug 3 — The Missing Element',
  summary: 'A one-letter typo in an id makes getElementById return null.',
  tier: 'both',
  ord: 15,
  instructionsMd: `# Bug 3 — The Missing Element

Open the console tab. You will see something like:

> TypeError: Cannot read properties of null (reading 'textContent')

That means getElementById gave you **null**: the name it looked for does not
exist on the page.

**Your mission:** find the typo and make the JavaScript agree with the HTML.

Remember module 9: an id is a name tag. The two names have to match exactly.`,
  starterFiles: {
    html: `<h1 id="output">...</h1>`,
    css: `body { font-family: system-ui, sans-serif; text-align: center; margin-top: 4rem; }
h1 { color: #15803d; }`,
    js: `// BUG: this name does not match the id on the page.
const output = document.getElementById('outpt');
output.textContent = 'Hello, debugger!';`,
  },
  hints: [
    'Compare the id in the HTML with the string inside getElementById.',
    'The HTML id is "output".',
    'One letter is missing. Add it.',
  ],
  checks: [
    {
      id: 'correct-id',
      label: 'The code targets the real #output element',
      type: 'regex',
      file: 'js',
      pattern: 'getElementById\\(\\s*["\']output["\']\\s*\\)',
      hint: 'Use getElementById("output").',
    },
    {
      id: 'typo-gone',
      label: 'The "outpt" typo is gone',
      type: 'notIncludes',
      file: 'js',
      value: 'outpt',
      hint: 'Fix the misspelled id.',
    },
  ],
};

/* ------------------------------------------------------------------ */
/* Lesson 4 — How AI Models Learn & Predict                            */
/* ------------------------------------------------------------------ */

const aiLabFiles: StarterFiles = {
  html: `<!doctype html>
<html>
<head><meta charset="utf-8"><title>Pattern Lab</title></head>
<body>
  <main class="lab">
    <h1>🔮 Pattern Lab</h1>
    <p class="hint">The lab learned that "double the number" means ×2. Give it a number.</p>
    <div class="row">
      <input id="input" type="number" value="4" />
      <button id="predict">Predict</button>
    </div>
    <p id="output" class="output">—</p>
    <div class="bar"><div id="confidence" class="fill"></div></div>
    <p id="note" class="note"></p>
  </main>
</body>
</html>`,
  css: `body { margin:0; background:#0b1020; color:#e6edf3; font-family:system-ui, sans-serif; }
.lab { max-width:560px; margin:48px auto; text-align:center; padding:0 16px; }
.row { display:flex; gap:10px; justify-content:center; margin:20px 0; }
input { width:120px; padding:10px; border-radius:10px; border:1px solid #30363d; background:#161b22; color:#fff; font-size:18px; }
button { padding:10px 18px; border:none; border-radius:10px; background:#58a6ff; color:#04101f; font-weight:700; cursor:pointer; }
.output { font-size:32px; font-weight:800; min-height:44px; }
.bar { height:14px; background:#161b22; border-radius:99px; overflow:hidden; margin:16px 0; }
.fill { height:100%; width:100%; background:#7ee787; transition:width .35s ease; }
.note { opacity:.8; }`,
  js: `// A tiny "model" that learned one pattern: double the number.
// Training examples it has seen: 1->2, 2->4, 3->6.
const examples = [
  { input: 1, output: 2 },
  { input: 2, output: 4 },
  { input: 3, output: 6 }
];

function predict(n) {
  // It noticed the rule "multiply by 2".
  const answer = n * 2;
  // BUG (on purpose): it is ALWAYS 100% sure, even for numbers it never saw.
  const confidence = 1;
  return { answer: answer, confidence: confidence };
}

const input = document.getElementById('input');
const output = document.getElementById('output');
const fill = document.getElementById('confidence');
const note = document.getElementById('note');

document.getElementById('predict').addEventListener('click', function () {
  const n = Number(input.value);
  const result = predict(n);
  output.textContent = String(result.answer);
  fill.style.width = Math.round(result.confidence * 100) + '%';
  fill.style.background = result.confidence > 0.7 ? '#7ee787' : '#f0883e';
  note.textContent = result.confidence > 0.7
    ? 'Confident guess.'
    : 'This input was outside the training examples — be careful!';
});`,
};

const lesson4: LessonSeed = {
  id: 'lsn_how_ai_learns',
  slug: 'how-ai-learns',
  title: 'How AI Models Learn & Predict',
  summary: 'Patterns, training examples, and why a model can sound confident while being completely wrong.',
  tier: 'both',
  ord: 12,
  contentMd: `# How AI Models Learn & Predict

An AI model is a **pattern machine**. It does not "know" facts the way you do.
It learns from *examples* and then predicts what usually comes next.

## Training examples are the whole world

Our Pattern Lab saw three examples of "double the number":

| input | output |
|-------|--------|
| 1     | 2      |
| 2     | 4      |
| 3     | 6      |

From those it infers the rule **×2**. For input 4 it predicts 8. That is a good
guess — but it is still a guess.

## Edge cases are where models break

What if you ask for \`-5\`? The rule still says \`-10\`, which might be fine. But ask
about something the model never saw — like "multiply a *word* by 2" — and it
will still produce an answer, because producing an answer is all it does.

That failure has a name: **hallucination**. The model fills a gap in its
training with something that *sounds* right.

## Confidence is not correctness

A model can be **confidently wrong**. In the starter, \`confidence\` is hard-coded
to \`1\` (100%) for every input, even ones outside the training set. Part of good
AI engineering is teaching a model — or a wrapper around it — to say
**"I'm not sure."**

## The three ideas to remember

1. **Training examples shape predictions.** Change the examples, change the model.
2. **Edge cases reveal the truth.** Test inputs the model never saw.
3. **Confidence must be earned.** High confidence on unseen input is a warning
   sign, not a victory.

## Try This Now

1. Predict \`4\` — you get \`8\` at 100% confidence.
2. Predict \`100\` — still 100% confident. Is it *right*? How would you know?
3. Predict something outside the pattern and notice the note never warns you.

Then fix it in **Teach It Doubt**.

Then make it your own in **Pattern Lab**.
`,
  diagram: {
    kind: 'flow',
    nodes: [
      { id: 'examples', label: 'Training examples' },
      { id: 'pattern', label: 'Learned pattern' },
      { id: 'predict', label: 'Prediction' },
      { id: 'confidence', label: 'Confidence' },
    ],
    edges: [
      { from: 'examples', to: 'pattern' },
      { from: 'pattern', to: 'predict' },
      { from: 'predict', to: 'confidence' },
    ],
  },
  videoUrl: null,
  videoPath: null,
  starter: { title: 'Pattern Lab', files: aiLabFiles },
};

const challenge4: ChallengeSeed = {
  id: 'chg_teach_doubt',
  slug: 'teach-it-doubt',
  title: 'Teach It Doubt',
  summary: 'Make the model admit when an input is outside its training examples.',
  tier: 'both',
  ord: 16,
  instructionsMd: `# Teach It Doubt

The model is always 100% confident. That is a hallucination waiting to happen.

**Your mission:** make \`predict(n)\` return a *lower confidence* when \`n\` is
outside the training inputs (1, 2, 3).

Requirements the checks look for:

1. A \`confidence\` variable that is **not** hard-coded to \`1\`.
2. A comparison that detects an unseen input (contains \`includes\` or \`indexOf\`).
3. The confidence drops (e.g. to \`0.4\`) for unseen inputs.
`,
  starterFiles: aiLabFiles,
  hints: [
    'Build a list of known inputs: const seen = examples.map(e => e.input);',
    'Check if it is unseen: if (!seen.includes(n)) { ... }',
    'Set confidence to 0.4 when unseen, otherwise 1.',
  ],
  checks: [
    {
      id: 'confidence-not-one',
      label: 'Confidence is no longer hard-coded to 1',
      type: 'notIncludes',
      file: 'js',
      value: 'const confidence = 1;',
      hint: 'Replace the constant 1 with a computed value.',
    },
    {
      id: 'detects-unseen',
      label: 'The code detects unseen inputs',
      type: 'regex',
      file: 'js',
      pattern: '(includes|indexOf)\\s*\\(',
      hint: 'Use seen.includes(n) or seen.indexOf(n).',
    },
    {
      id: 'lower-confidence',
      label: 'Unseen inputs get a lower confidence',
      type: 'regex',
      file: 'js',
      pattern: 'confidence\\s*=\\s*0?\\.[0-9]+',
      hint: 'Set confidence to something like 0.4 for unseen inputs.',
    },
  ],
};

/* ------------------------------------------------------------------ */
/* Lesson 5 — Prompt Engineering & Guardrails                          */
/* ------------------------------------------------------------------ */

const promptLabFiles: StarterFiles = {
  html: `<!doctype html>
<html>
<head><meta charset="utf-8"><title>Prompt Doctor</title></head>
<body>
  <main class="doctor">
    <h1>🩺 Prompt Doctor</h1>
    <p class="hint">Write a prompt for an AI. The checklist scores how precise it is.</p>
    <textarea id="prompt" rows="6">make a game</textarea>
    <button id="check">Check my prompt</button>
    <ul id="checklist" class="checklist"></ul>
    <p id="score" class="score"></p>
  </main>
</body>
</html>`,
  css: `body { margin:0; background:#0d1117; color:#e6edf3; font-family:system-ui, sans-serif; }
.doctor { max-width:620px; margin:40px auto; padding:0 16px; }
textarea { width:100%; box-sizing:border-box; padding:14px; border-radius:12px; border:1px solid #30363d; background:#161b22; color:#fff; font-size:16px; font-family:inherit; }
button { margin:14px 0; padding:10px 18px; border:none; border-radius:10px; background:#7ee787; color:#04120a; font-weight:700; cursor:pointer; }
.checklist { list-style:none; padding:0; line-height:2; }
.checklist li { padding:6px 12px; border-radius:8px; background:#161b22; margin-bottom:8px; }
.pass { color:#7ee787; }
.fail { color:#f0883e; }
.score { font-size:20px; font-weight:700; }`,
  js: `// A prompt is good when it gives the model a role, constraints, and a format.
const rules = [
  { id: 'role', label: 'Names a role (e.g. "You are a ...")', test: function (p) { return /you are|act as|as a/i.test(p); } },
  { id: 'constraints', label: 'Gives constraints (must / only / no)', test: function (p) { return /must|only|do not|don't|no /i.test(p); } },
  { id: 'format', label: 'Asks for a format (list / JSON / steps)', test: function (p) { return /json|list|steps|table/i.test(p); } }
];

const promptEl = document.getElementById('prompt');
const checklistEl = document.getElementById('checklist');
const scoreEl = document.getElementById('score');

document.getElementById('check').addEventListener('click', function () {
  const prompt = promptEl.value;
  let passed = 0;
  checklistEl.innerHTML = '';
  rules.forEach(function (rule) {
    const ok = rule.test(prompt);
    if (ok) passed += 1;
    const li = document.createElement('li');
    li.className = ok ? 'pass' : 'fail';
    li.textContent = (ok ? '✅ ' : '❌ ') + rule.label;
    checklistEl.appendChild(li);
  });
  scoreEl.textContent = 'Score: ' + passed + ' / ' + rules.length;
});`,
};

const lesson5: LessonSeed = {
  id: 'lsn_prompt_engineering',
  slug: 'prompt-engineering',
  title: 'Prompt Engineering & Guardrails',
  summary: 'Vague vs precise specs, system instructions, and constraints that keep an AI on the rails.',
  tier: 'both',
  ord: 13,
  contentMd: `# Prompt Engineering & Guardrails

A prompt is a **specification**. The clearer the spec, the less the model has to
guess — and guessing is where bad output comes from.

## Vague vs precise

Vague:

> make a game

Precise:

> You are a friendly coding tutor. Build a **single-file HTML** game for a
> 10-year-old. It **must** use arrow keys and **must not** use any external
> libraries. Return only the code, in one code block.

The precise version gives three things: a **role**, **constraints**, and an
**output format**.

## The three-part recipe

1. **Role** — "You are a …" sets the voice and expertise.
2. **Constraints** — what to do, and just as important, what *not* to do.
3. **Format** — exactly how the answer should look (JSON, a list, steps, code).

## System vs user instructions

In bigger apps there are two layers:

- **System instructions** — the permanent rules ("never give the full solution").
- **User message** — the one question ("why is my ball not bouncing?").

Guardrails usually live in the system layer, because users can type anything.

## Guardrails matter most for kids

If an app is for children, the prompt must say so. A guardrail like *"if asked
about anything unsafe, redirect to a parent"* is part of the design, not an
afterthought.

## Try This Now

1. Type "make a game" and check the score — it should be 0.
2. Rewrite it with a role, a constraint, and a format, then check again.
3. Aim for 3 / 3.

Then take on **Rewrite the Prompt**.

Then make it your own in **Prompt Doctor**.
`,
  diagram: {
    kind: 'steps',
    nodes: [
      { id: 'role', label: 'Role' },
      { id: 'constraints', label: 'Constraints' },
      { id: 'format', label: 'Format' },
    ],
  },
  videoUrl: null,
  videoPath: null,
  starter: { title: 'Prompt Doctor', files: promptLabFiles },
};

const challenge5: ChallengeSeed = {
  id: 'chg_rewrite_prompt',
  slug: 'rewrite-the-prompt',
  title: 'Rewrite the Prompt',
  summary: 'Turn "make a game" into a precise spec with a role, constraints, and an output format.',
  tier: 'both',
  ord: 17,
  instructionsMd: `# Rewrite the Prompt

The starter prompt is vague: \`make a game\`.

**Your mission:** rewrite the value of \`prompt\` in the JavaScript so it contains:

1. a **role** ("You are a ..." / "Act as ...")
2. a **constraint** ("must", "only", "do not", "no ")
3. an **output format** ("JSON", "list", "steps", "table")
4. at least **80 characters** long.

The checks read the \`prompt\` string in your code.
`,
  starterFiles: {
    html: `<!doctype html>
<html>
<head><meta charset="utf-8"><title>Rewrite</title></head>
<body>
  <main>
    <h1>Rewrite the Prompt</h1>
    <p id="out"></p>
  </main>
</body>
</html>`,
    css: `body { font-family: system-ui, sans-serif; background:#0d1117; color:#e6edf3; padding:40px; }
#out { background:#161b22; padding:16px; border-radius:12px; white-space:pre-wrap; }`,
    js: `// Rewrite this vague prompt into a precise specification.
const prompt = 'make a game';

document.getElementById('out').textContent = prompt;`,
  },
  hints: [
    'Start with: "You are a friendly coding tutor."',
    'Add constraints like "It must be a single HTML file and must not use libraries."',
    'Ask for a format: "Return the answer as a numbered list."',
  ],
  checks: [
    {
      id: 'has-role',
      label: 'The prompt names a role',
      type: 'regex',
      file: 'js',
      pattern: '(you are|act as|as a)\\s',
      flags: 'i',
      hint: 'Write "You are a ..." inside the prompt.',
    },
    {
      id: 'has-constraints',
      label: 'The prompt gives constraints',
      type: 'regex',
      file: 'js',
      pattern: '(must|only|do not|no )',
      flags: 'i',
      hint: 'Use "must", "only", or "do not".',
    },
    {
      id: 'has-format',
      label: 'The prompt asks for a format',
      type: 'regex',
      file: 'js',
      pattern: '(json|list|steps|table)',
      flags: 'i',
      hint: 'Ask for a list, JSON, or numbered steps.',
    },
    {
      id: 'long-enough',
      label: 'The prompt is at least 80 characters',
      type: 'jsEval',
      file: 'js',
      code: 'const m = js.match(/const\\s+prompt\\s*=\\s*([\\s\\S]*?);/); return !!m && m[1].length >= 80;',
      hint: 'Add more detail — aim for 80+ characters.',
    },
  ],
};

/* ------------------------------------------------------------------ */
/* Lesson 6 — First Agentic Build                                      */
/* ------------------------------------------------------------------ */

const catcherFiles: StarterFiles = {
  html: `<!doctype html>
<html>
<head><meta charset="utf-8"><title>Star Catcher</title></head>
<body>
  <main class="shell">
    <h1>⭐ Star Catcher</h1>
    <p class="hint">Move with ← → to catch falling stars.</p>
    <canvas id="game" width="420" height="320"></canvas>
  </main>
</body>
</html>`,
  css: `body { margin:0; background:#0a0f1e; color:#e6edf3; font-family:system-ui, sans-serif; text-align:center; }
.shell { padding:24px; }
canvas { display:block; margin:12px auto; background:#0d1730; border-radius:14px; }
.hint { opacity:.75; }`,
  js: `const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width;
const H = canvas.height;

const basket = { x: W / 2 - 35, y: H - 34, w: 70, h: 14 };
const stars = [];
let frame = 0;

document.addEventListener('keydown', function (e) {
  if (e.key === 'ArrowLeft') basket.x -= 26;
  if (e.key === 'ArrowRight') basket.x += 26;
  basket.x = Math.max(0, Math.min(W - basket.w, basket.x));
});

function spawnStar() {
  stars.push({ x: Math.random() * (W - 16), y: -16, r: 8, speed: 2 + Math.random() * 2 });
}

function update() {
  frame += 1;
  if (frame % 45 === 0) spawnStar();

  for (let i = stars.length - 1; i >= 0; i--) {
    const s = stars[i];
    s.y += s.speed;
    // Caught?
    if (s.y + s.r > basket.y && s.x > basket.x && s.x < basket.x + basket.w) {
      stars.splice(i, 1);
    } else if (s.y > H + 20) {
      stars.splice(i, 1);
    }
  }
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  // Stars
  ctx.fillStyle = '#ffd166';
  stars.forEach(function (s) {
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  });
  // Basket
  ctx.fillStyle = '#58a6ff';
  ctx.fillRect(basket.x, basket.y, basket.w, basket.h);
}

function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}
loop();`,
};

const lesson6: LessonSeed = {
  id: 'lsn_first_agentic_build',
  slug: 'first-agentic-build',
  title: 'Your First Agentic Build',
  summary: 'Spec → Plan → Diff → Test: how to work with an AI agent like a senior engineer, not a vending machine.',
  tier: 'both',
  ord: 14,
  contentMd: `# Your First Agentic Build

An **agent** is an AI that does more than chat: it plans, edits files, and runs
tests. Working with one is a skill. The loop has four stages.

## 1. Spec

Say exactly what "done" looks like **before** the agent touches code.

> Add a power-up star that doubles points for 5 seconds, and a scoreboard that
> shows the current score.

A good spec names the *behaviour*, the *look*, and the *edge cases*.

## 2. Plan

Ask the agent to break the spec into **ordered steps**. Three steps is a sweet
spot — small enough to review, big enough to matter.

> 1. Add a scoreboard element and score variable.
> 2. Add a power-up star that spawns occasionally.
> 3. Wire the multiplier and update the display.

Review the plan *before* any code is written. This is where most bugs are
cheapest to catch.

## 3. Diff

Now the agent proposes **changes**. A diff shows old vs new line by line. Your
job is to **approve or reject each chunk**, not to accept everything blindly.

Ask: *does this chunk do what the plan said, and nothing else?*

## 4. Test

Finally, run the tests. A passing test is proof the behaviour actually works —
not just that the code *looks* right.

\`\`\`text
Spec  ->  Plan  ->  Diff  ->  Test
  ^                              |
  +------------------------------+   (repeat until green)
\`\`\`

## The mindset

- The **spec** is the contract.
- The **plan** is the map.
- The **diff** is where you stay awake.
- The **test** is the truth.

## Try This Now

The starter is a Star Catcher arcade game. Use the built-in **Agent Stages**
panel (Plan, Diff, Test) on this lesson to see each stage, then take on
**Power-Ups & Scoreboard** and make the changes yourself.

Then make it your own in **Star Catcher Arcade**.
`,
  diagram: {
    kind: 'cycle',
    nodes: [
      { id: 'spec', label: 'Spec' },
      { id: 'plan', label: 'Plan' },
      { id: 'diff', label: 'Diff' },
      { id: 'test', label: 'Test' },
    ],
  },
  videoUrl: null,
  videoPath: null,
  starter: { title: 'Star Catcher Arcade', files: catcherFiles },
};

const challenge6: ChallengeSeed = {
  id: 'chg_powerups_scoreboard',
  slug: 'power-ups-and-scoreboard',
  title: 'Power-Ups & Scoreboard',
  summary: 'Add a scoreboard and a power-up star that doubles points for a few seconds.',
  tier: 'builder',
  ord: 18,
  instructionsMd: `# Power-Ups & Scoreboard

Ship the spec from the lesson against the Star Catcher game.

Requirements:

1. **Scoreboard** — an element with \`id="score"\` in the HTML.
2. **Score** — a \`score\` variable in JS that goes up when a star is caught.
3. **Power-up** — a \`powerUp\` feature (a variable, function, or flag) that
   doubles points for a few seconds.

The checks are static: they look for the scoreboard element, the score update,
and power-up wiring. Then run the game and play it for real.
`,
  starterFiles: catcherFiles,
  hints: [
    'Add <span id="score">0</span> to the HTML.',
    'Create let score = 0; and let multiplier = 1;',
    'In the caught branch: score += 1 * multiplier; then update the score element.',
    'Add a powerUp flag and a setTimeout to turn it off after 5 seconds.',
  ],
  checks: [
    {
      id: 'scoreboard',
      label: 'The HTML has a #score element',
      type: 'regex',
      file: 'html',
      pattern: 'id\\s*=\\s*["\']score["\']',
      hint: 'Add an element with id="score".',
    },
    {
      id: 'score-var',
      label: 'The JS keeps a score',
      type: 'regex',
      file: 'js',
      pattern: '(let|const|var)\\s+score\\b',
      hint: 'Create a score variable.',
    },
    {
      id: 'score-update',
      label: 'The score increases when a star is caught',
      type: 'regex',
      file: 'js',
      pattern: 'score\\s*(\\+=|=\\s*score\\s*\\+)',
      hint: 'Add score += 1; when a star is caught.',
    },
    {
      id: 'powerup',
      label: 'A power-up feature exists',
      type: 'regex',
      file: 'js',
      pattern: 'power ?up|powerUp|multiplier',
      flags: 'i',
      hint: 'Add a powerUp flag and a multiplier.',
    },
  ],
};

/* ------------------------------------------------------------------ */
/* Exports                                                             */
/* ------------------------------------------------------------------ */

/**
 * Stage 0 and the HTML-boxes bridge sit in front of Stage 1, so every
 * pre-existing module shifts up by the number of rows in front of it. The shift
 * lives here (not in the literals) so the Stage 1/2 seed files keep their
 * readable 1-based ords.
 */
const STAGE0_LESSON_COUNT = STAGE0_LESSONS.length;
const STAGE0_CHALLENGE_COUNT = STAGE0_CHALLENGES.length;
const HTMLLAB_LESSON_COUNT = HTMLLAB_LESSONS.length;
const HTMLLAB_CHALLENGE_COUNT = HTMLLAB_CHALLENGES.length;
const BRIDGE_LESSON_COUNT = STAGE0_LESSON_COUNT + HTMLLAB_LESSON_COUNT;
const BRIDGE_CHALLENGE_COUNT = STAGE0_CHALLENGE_COUNT + HTMLLAB_CHALLENGE_COUNT;

/**
 * Lesson → challenge continuity, keyed by lesson slug. This is the single
 * source for the mapping so the tables are easy to review in one place; the
 * seed copies it onto every `LessonSeed` and the content check validates it.
 * Keep the order: the first slug is the primary "Go to Play" mission.
 */
export const LESSON_CHALLENGE_LINKS: Record<string, string[]> = {
  'rules-around-you': ['rule-cat-and-mouse', 'rule-sun-or-lamp', 'rule-not-raining'],
  'turtle-first-steps': ['turtle-reach-star', 'turtle-around-wall', 'turtle-two-apples'],
  'turtle-repeat': ['turtle-draw-square', 'turtle-draw-staircase'],
  'order-matters': ['order-morning-routine', 'order-make-a-sandwich', 'order-dance-moves'],
  'html-is-boxes': ['boxes-basic', 'boxes-card', 'boxes-list', 'boxes-style'],
  'truth-and-rules': ['rules-of-the-world'],
  'when-then': ['cat-and-the-door'],
  otherwise: ['otherwise'],
  'and-or-not': ['both-at-once', 'badge-day'],
  'step-by-step': ['order-the-steps'],
  'when-it-happens': ['when-it-happens'],
  'again-and-again': ['again-and-again'],
  'remembering-things': ['remembering-things'],
  'how-apps-work': ['add-a-rain-button'],
  'game-loop-physics': ['count-your-bounces'],
  'logic-state-debugging': [
    'bug-hunt-1-fair-judge',
    'bug-hunt-2-greedy-branch',
    'bug-hunt-3-missing-element',
  ],
  'how-ai-learns': ['teach-it-doubt'],
  'prompt-engineering': ['rewrite-the-prompt'],
  'first-agentic-build': ['power-ups-and-scoreboard'],
};

export const LESSON_SEEDS: LessonSeed[] = [
  ...STAGE0_LESSONS,
  ...HTMLLAB_LESSONS.map((l, index) => ({ ...l, ord: STAGE0_LESSON_COUNT + index + 1 })),
  ...[...LOGIC_LESSONS, lesson1, lesson2, lesson3, lesson4, lesson5, lesson6].map((l) => ({
    ...l,
    ord: l.ord + BRIDGE_LESSON_COUNT,
  })),
].map((l) => ({
  ...l,
  challengeSlugs: LESSON_CHALLENGE_LINKS[l.slug] ?? [],
  concept: LESSON_CONCEPTS[l.slug],
}));

export const CHALLENGE_SEEDS: ChallengeSeed[] = [
  ...STAGE0_CHALLENGES,
  ...HTMLLAB_CHALLENGES.map((c, index) => ({ ...c, ord: STAGE0_CHALLENGE_COUNT + index + 1 })),
  ...[...LOGIC_CHALLENGES, challenge1, challenge2, bug1, bug2, bug3, challenge4, challenge5, challenge6].map(
    (c) => ({
      ...c,
      ord: c.ord + BRIDGE_CHALLENGE_COUNT,
    }),
  ),
];

export const DEFAULT_DAILY_AI_LIMIT = 50;
