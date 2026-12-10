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
import type { Puzzle } from '../lib/ruleworld';

export interface StarterFiles {
  html: string;
  css: string;
  js: string;
}

export type LessonKind = 'code' | 'unplugged';
export type ChallengeKind = 'code' | 'ruleworld' | 'choice';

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

That is if / else. You met it as "Otherwise". This is the same idea wearing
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
  title: 'Game Loop & Physics',
  summary: 'requestAnimationFrame, coordinates, velocity, and collision — the four ingredients of every game.',
  tier: 'both',
  ord: 10,
  contentMd: `# Game Loop & Physics

A game is a loop that runs about 60 times every second. Each trip around the
loop is called a **frame**.

## The loop

\`\`\`js
function loop() {
  update();          // move everything
  draw();            // paint everything
  requestAnimationFrame(loop); // do it again next frame
}
loop();
\`\`\`

\`requestAnimationFrame\` asks the browser to call us again just before the next
screen refresh. That timing is what makes motion look smooth.

## Coordinates

The canvas is a grid. \`(0, 0)\` is the **top-left**. \`x\` grows to the right, and
\`y\` grows **downward** (this surprises almost everyone the first time).

## Velocity

Velocity is "how much position changes each frame":

\`\`\`js
ball.x += ball.vx;
ball.y += ball.vy;
\`\`\`

Want the ball faster? Make \`vx\` and \`vy\` bigger. Want it to bounce? Flip the
sign: \`vx *= -1\`.

## Collision = overlap test

Two rectangles overlap when they overlap on **both** axes. For the paddle we ask
"is the ball low enough, and also inside the paddle's left/right edges?"

\`\`\`js
if (ball.y + ball.r > paddle.y &&
    ball.x > paddle.x &&
    ball.x < paddle.x + PADDLE_W) {
  ball.vy = -Math.abs(ball.vy);
}
\`\`\`

## Tuning is design

The constants at the top of the starter are the *feel* of the game:

- \`BALL_SPEED\` — how frantic it is
- \`PADDLE_SPEED\` — how forgiving controls are
- \`BRICK_ROWS\` / \`BRICK_COLS\` — how long a round lasts

## Try This Now

1. Run the game. Move the paddle with the arrow keys.
2. Change \`BALL_SPEED\` to \`2\` (calm) then \`7\` (chaos).
3. Change \`BRICK_ROWS\` to \`2\` and clear the board faster.

Then take on **Count Your Bounces**.
`,
  diagram: {
    kind: 'loop',
    nodes: [
      { id: 'update', label: 'update()' },
      { id: 'draw', label: 'draw()' },
      { id: 'raf', label: 'requestAnimationFrame' },
    ],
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

Right now bricks disappear but nothing is counted. Add a **scoreboard**.

1. In the HTML, add an element with \`id="score"\` that starts at \`0\`.
2. In the JavaScript, create a \`score\` variable.
3. Add \`1\` to the score every time a brick is hit.
4. Write the score into the scoreboard element.

The checks look for the score element and the \`score +=\` update.
`,
  starterFiles: breakoutFiles,
  hints: [
    'In HTML add: <p>Score: <span id="score">0</span></p>',
    'Create let score = 0; near the top of the JS.',
    'Inside the brick collision block, add score += 1;',
    'Then update document.getElementById("score").textContent = score;',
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
      id: 'score-increment',
      label: 'The score increases when a brick is hit',
      type: 'regex',
      file: 'js',
      pattern: 'score\\s*\\+=\\s*1',
      hint: 'Add score += 1; inside the brick collision block.',
    },
    {
      id: 'score-variable',
      label: 'A score variable exists',
      type: 'regex',
      file: 'js',
      pattern: '(let|const|var)\\s+score\\b',
      hint: 'Create a score variable near the top of the JS.',
    },
  ],
};

/* ------------------------------------------------------------------ */
/* Lesson 3 — Logic, State & Debugging (3 broken apps)                 */
/* ------------------------------------------------------------------ */

const bugHuntDashboard: StarterFiles = {
  html: `<!doctype html>
<html>
<head><meta charset="utf-8"><title>Bug Hunt</title></head>
<body>
  <main class="hub">
    <h1>🐛 Bug Hunt</h1>
    <p>Three tiny apps are broken. Open each challenge, read the clues, and fix it.</p>
    <ol class="bugs">
      <li><strong>Bug 1 — The Fair Judge:</strong> the win check is always true.</li>
      <li><strong>Bug 2 — The Shy List:</strong> the list grows one item too far.</li>
      <li><strong>Bug 3 — The Missing Element:</strong> the page throws a console error.</li>
    </ol>
    <p class="tip">Tip: open the browser console (F12) — real bugs tell you their address.</p>
  </main>
</body>
</html>`,
  css: `body { margin: 0; background: #1b1b2f; color: #eaeaff; font-family: system-ui, sans-serif; }
.hub { max-width: 620px; margin: 48px auto; padding: 0 16px; }
h1 { margin-bottom: 8px; }
.bugs { line-height: 1.9; background: #26264a; border-radius: 14px; padding: 18px 30px; }
.tip { opacity: .75; font-size: 14px; }`,
  js: `// This dashboard is a menu. The real debugging happens in the challenges.
console.log('Pick a bug hunt challenge to begin.');`,
};

const lesson3: LessonSeed = {
  id: 'lsn_logic_debug',
  slug: 'logic-state-debugging',
  title: 'Logic, State & Debugging',
  summary: 'Conditionals, arrays, and the single skill that matters most: reading an error message calmly.',
  tier: 'both',
  ord: 11,
  contentMd: `# Logic, State & Debugging

Bugs are not failures. They are the app telling you where your *mental model* and
the *real code* disagree.

## Conditionals

\`if\` asks a yes/no question. The most common bug is using \`=\` (assignment)
where you meant \`===\` (comparison):

\`\`\`js
if (score = 10)  // BUG: assigns 10, always truthy
if (score === 10) // correct: compares
\`\`\`

## Arrays and their edges

Arrays are numbered from \`0\`. For three items the valid indexes are \`0,1,2\`.
The classic off-by-one bug is looping \`i <= items.length\`, which reaches index 3
and reads \`undefined\`:

\`\`\`js
for (let i = 0; i < items.length; i++) { ... } // correct
\`\`\`

## Reading a console error

A thrown error is a gift. Read it **top to bottom**:

1. *What type* is it? (\`TypeError\`, \`ReferenceError\`)
2. *What message?* e.g. "Cannot read properties of null (reading 'textContent')"
3. *Where?* The file and line number.

That message means: something you expected to exist was \`null\`. Usually a typo
in an id, or the script ran before the element existed.

## The debugging loop

1. Reproduce it every time.
2. Say the expected and the actual out loud.
3. Find the smallest line that could cause the gap.
4. Change **one** thing.
5. Re-run.

## Try This Now

Open each of the three **Bug Hunt** challenges. Each ships broken. Use the clues
and the console to fix them. When all checks go green, you have debugged for real.
`,
  diagram: {
    kind: 'steps',
    nodes: [
      { id: 'repro', label: '1. Reproduce' },
      { id: 'expect', label: '2. Expected vs actual' },
      { id: 'narrow', label: '3. Narrow it down' },
      { id: 'fix', label: '4. Fix one thing' },
      { id: 'rerun', label: '5. Re-run' },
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
  summary: 'The win check is always true. Find the assignment where a comparison belongs.',
  tier: 'both',
  ord: 13,
  instructionsMd: `# Bug 1 — The Fair Judge

This app is supposed to win only when \`score\` is exactly \`10\`.

But it always says "You win!" — even at score 3.

**Your mission:** find the bug and fix it so the comparison actually compares.

Run it and check the result. Look closely at the \`if (...)\` line.
`,
  starterFiles: {
    html: `<!doctype html>
<html>
<head><meta charset="utf-8"><title>Fair Judge</title></head>
<body>
  <main>
    <h1>The Fair Judge</h1>
    <p id="result">...</p>
  </main>
</body>
</html>`,
    css: `body { font-family: system-ui, sans-serif; text-align: center; margin-top: 60px; background:#101827; color:#e5e7eb; }
#result { font-size: 28px; font-weight: 700; }`,
    js: `let score = 3;
let message = '';

// BUG: this assigns 10 instead of comparing.
if (score = 10) {
  message = 'You win!';
} else {
  message = 'Try again.';
}

document.getElementById('result').textContent = message;`,
  },
  hints: [
    'In JavaScript, = assigns and === compares.',
    'Change if (score = 10) to if (score === 10).',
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
  id: 'chg_bug_shy_list',
  slug: 'bug-hunt-2-shy-list',
  title: 'Bug 2 — The Shy List',
  summary: 'The loop runs one step too far and prints a mystery fourth item.',
  tier: 'both',
  ord: 14,
  instructionsMd: `# Bug 2 — The Shy List

The list should show exactly three fruits: apple, banana, cherry.

Instead it shows a fourth line that says "undefined".

**Your mission:** fix the loop so it stops at the last real item.

Hint: arrays start at index 0. For three items the last index is 2.
`,
  starterFiles: {
    html: `<!doctype html>
<html>
<head><meta charset="utf-8"><title>Shy List</title></head>
<body>
  <main>
    <h1>Fruit List</h1>
    <ul id="list"></ul>
  </main>
</body>
</html>`,
    css: `body { font-family: system-ui, sans-serif; background:#0f172a; color:#e2e8f0; padding:40px; }
ul { font-size:20px; line-height:1.8; }`,
    js: `const items = ['apple', 'banana', 'cherry'];
let list = '';

// BUG: <= goes one past the last item.
for (let i = 0; i <= items.length; i++) {
  list += '<li>' + items[i] + '</li>';
}

document.getElementById('list').innerHTML = list;`,
  },
  hints: [
    'items.length is 3, so i <= 3 reaches i = 3, which does not exist.',
    'Change <= to <.',
  ],
  checks: [
    {
      id: 'uses-less-than',
      label: 'The loop stops before the end',
      type: 'regex',
      file: 'js',
      pattern: 'i\\s*<\\s*items\\.length',
      hint: 'Use i < items.length in the for loop.',
    },
    {
      id: 'no-less-equal',
      label: 'The <= off-by-one is gone',
      type: 'notIncludes',
      file: 'js',
      value: 'i <= items.length',
      hint: 'Remove the <= comparison.',
    },
  ],
};

const bug3: ChallengeSeed = {
  id: 'chg_bug_missing_element',
  slug: 'bug-hunt-3-missing-element',
  title: 'Bug 3 — The Missing Element',
  summary: 'A typo in an id makes getElementById return null and the app throws.',
  tier: 'both',
  ord: 15,
  instructionsMd: `# Bug 3 — The Missing Element

Open the console. You will see something like:

> TypeError: Cannot read properties of null (reading 'textContent')

That means \`getElementById(...)\` returned \`null\` — the id it looked for does not
exist in the HTML.

**Your mission:** find the typo and make the JavaScript match the element in the
page.
`,
  starterFiles: {
    html: `<!doctype html>
<html>
<head><meta charset="utf-8"><title>Missing Element</title></head>
<body>
  <main>
    <h1 id="output">...</h1>
  </main>
</body>
</html>`,
    css: `body { font-family: system-ui, sans-serif; text-align:center; margin-top:60px; background:#111827; color:#f9fafb; }
h1 { color:#7ee787; }`,
    js: `// BUG: the id here does not match the element in the HTML.
const output = document.getElementById('outpt');
output.textContent = 'Hello, debugger!';`,
  },
  hints: [
    'Compare the id in the HTML with the string inside getElementById().',
    'The HTML id is "output".',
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

export const LESSON_SEEDS: LessonSeed[] = [
  ...LOGIC_LESSONS,
  lesson1,
  lesson2,
  lesson3,
  lesson4,
  lesson5,
  lesson6,
];

export const CHALLENGE_SEEDS: ChallengeSeed[] = [
  ...LOGIC_CHALLENGES,
  challenge1,
  challenge2,
  bug1,
  bug2,
  bug3,
  challenge4,
  challenge5,
  challenge6,
];

export const DEFAULT_DAILY_AI_LIMIT = 50;
