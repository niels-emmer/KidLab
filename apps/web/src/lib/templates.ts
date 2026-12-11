import type { LessonTier, ProjectFiles } from "@/lib/api";

/**
 * A single Explorer control. One schema per template keeps the panel honest:
 * a template with no `knobs` shows no controls at all (never another
 * template's). See `shared-knobs` docs and `check-templates.ts`.
 */
export type KnobSpec =
  | {
      kind: "choice";
      id: string;
      label: string;
      hint: string;
      options: { value: string; label: string; swatch?: string }[];
      default: string;
    }
  | {
      kind: "slider";
      id: string;
      label: string;
      hint: string;
      min: number;
      max: number;
      step: number;
      default: number;
    }
  | { kind: "toggle"; id: string; label: string; hint: string; default: boolean };

export interface TemplateKnobs {
  specs: KnobSpec[];
  generate(values: Record<string, string | number | boolean>): ProjectFiles;
}

export interface StarterTemplate {
  id: string;
  title: string;
  description: string;
  tier: LessonTier;
  emoji: string;
  files: ProjectFiles;
  /** Present only for templates that support the Explorer knob panel. */
  knobs?: TemplateKnobs;
  /** Playing this template needs a keyboard (arrows/space), so label it honestly. */
  needsKeyboard?: boolean;
}

export const blankWebApp: ProjectFiles = {
  html: `<main class="app">
  <h1>Hello, KidLab! 👋</h1>
  <p>This is your blank canvas. Change the words, the colours, and the code.</p>
  <button id="cheer">Give me a cheer</button>
  <p id="message" class="message" aria-live="polite"></p>
</main>`,
  css: `* { box-sizing: border-box; }
body { margin: 0; font-family: system-ui, sans-serif; background: #eef2ff; }
.app {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 32px;
  text-align: center;
}
h1 { font-size: clamp(28px, 6vw, 44px); margin: 0; color: #312e81; }
p { color: #4338ca; max-width: 34ch; margin: 0; }
button {
  font-size: 18px;
  padding: 14px 26px;
  border: 0;
  border-radius: 999px;
  background: #4f46e5;
  color: white;
  cursor: pointer;
}
button:hover { background: #4338ca; }
.message { font-size: 22px; font-weight: 700; min-height: 32px; color: #be185d; }`,
  js: `const cheers = ["You've got this! 🚀", "Keep going! ⭐", "Amazing work! 🎉", "So creative! 🎨"];
let next = 0;
const message = document.getElementById("message");
document.getElementById("cheer").addEventListener("click", function () {
  message.textContent = cheers[next % cheers.length];
  next = next + 1;
});
console.log("Blank app is ready.");`,
};

export const canvasArcade: ProjectFiles = {
  html: `<canvas id="game" width="360" height="360"></canvas>
<p class="hud">Score: <span id="score">0</span> — move with the arrow keys</p>`,
  css: `* { box-sizing: border-box; }
body {
  margin: 0;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  background: #0f172a;
  font-family: system-ui, sans-serif;
}
canvas { border-radius: 16px; box-shadow: 0 20px 60px -20px #38bdf8; }
.hud { color: #e2e8f0; font-weight: 700; margin: 0; }`,
  js: `const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("score");
const player = { x: 170, y: 170, size: 24, speed: 3 };
const coin = { x: 60, y: 60, size: 16 };
let score = 0;
const keys = {};

document.addEventListener("keydown", function (e) { keys[e.key] = true; });
document.addEventListener("keyup", function (e) { keys[e.key] = false; });

function resetCoin() {
  coin.x = Math.random() * (canvas.width - coin.size);
  coin.y = Math.random() * (canvas.height - coin.size);
}

function overlaps() {
  return (
    player.x < coin.x + coin.size &&
    player.x + player.size > coin.x &&
    player.y < coin.y + coin.size &&
    player.y + player.size > coin.y
  );
}

function update() {
  if (keys["ArrowLeft"] || keys["a"]) player.x -= player.speed;
  if (keys["ArrowRight"] || keys["d"]) player.x += player.speed;
  if (keys["ArrowUp"] || keys["w"]) player.y -= player.speed;
  if (keys["ArrowDown"] || keys["s"]) player.y += player.speed;
  player.x = Math.max(0, Math.min(canvas.width - player.size, player.x));
  player.y = Math.max(0, Math.min(canvas.height - player.size, player.y));
  if (overlaps()) {
    score = score + 1;
    scoreEl.textContent = String(score);
    console.log("Coin collected. Score:", score);
    resetCoin();
  }
}

function draw() {
  ctx.fillStyle = "#111c33";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#fbbf24";
  ctx.beginPath();
  ctx.arc(coin.x + coin.size / 2, coin.y + coin.size / 2, coin.size / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#38bdf8";
  ctx.fillRect(player.x, player.y, player.size, player.size);
}

function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}
loop();
console.log("Arcade game started.");`,
};

export const interactiveStory: ProjectFiles = {
  html: `<main class="story">
  <h1 id="title">The Moon Door</h1>
  <p id="text"></p>
  <div id="choices" class="choices"></div>
</main>`,
  css: `* { box-sizing: border-box; }
body { margin: 0; font-family: Georgia, serif; background: #1e1b4b; color: #e0e7ff; }
.story {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 20px;
  max-width: 560px;
  margin: 0 auto;
  padding: 32px;
}
h1 { font-size: clamp(26px, 6vw, 40px); margin: 0; color: #c7d2fe; }
p { font-size: 20px; line-height: 1.6; min-height: 64px; margin: 0; }
.choices { display: flex; flex-direction: column; gap: 12px; }
button {
  font-size: 18px;
  padding: 16px 20px;
  border: 2px solid #818cf8;
  border-radius: 14px;
  background: transparent;
  color: #e0e7ff;
  cursor: pointer;
  text-align: left;
}
button:hover { background: #312e81; }`,
  js: `const story = {
  start: {
    text: "You find a door glowing on the moon. What do you do?",
    choices: [
      { label: "Open it", next: "open" },
      { label: "Knock", next: "knock" }
    ]
  },
  open: {
    text: "It opens into a garden of stars. You step through!",
    choices: [{ label: "Explore the garden", next: "garden" }]
  },
  knock: {
    text: "A sleepy robot answers. 'Password?' it asks.",
    choices: [
      { label: "Say 'please'", next: "please" },
      { label: "Run away", next: "run" }
    ]
  },
  garden: {
    text: "The garden gives you a jar of starlight. You win! ✨",
    choices: [{ label: "Play again", next: "start" }]
  },
  please: {
    text: "The robot smiles and lets you in. You win! 🤖",
    choices: [{ label: "Play again", next: "start" }]
  },
  run: {
    text: "You trip on a crater. The moon laughs. Try again!",
    choices: [{ label: "Restart", next: "start" }]
  }
};

const textEl = document.getElementById("text");
const choicesEl = document.getElementById("choices");

function show(key) {
  const scene = story[key];
  textEl.textContent = scene.text;
  choicesEl.innerHTML = "";
  for (const choice of scene.choices) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = choice.label;
    button.addEventListener("click", function () { show(choice.next); });
    choicesEl.appendChild(button);
  }
  console.log("Scene:", key);
}

show("start");`,
};

export const promptLogicTester: ProjectFiles = {
  html: `<main class="tester">
  <h1>Prompt &amp; Logic Tester</h1>
  <p class="hint">Type a prompt. The "model" uses simple rules — watch how the words you choose change the reply.</p>
  <textarea id="prompt" rows="3" placeholder="Ask for a story, a joke, or a poem..."></textarea>
  <button id="send">Send prompt</button>
  <section class="reply">
    <h2>Model reply</h2>
    <p id="output" aria-live="polite">Waiting for your prompt...</p>
  </section>
</main>`,
  css: `* { box-sizing: border-box; }
body { margin: 0; font-family: system-ui, sans-serif; background: #ecfeff; color: #164e63; }
.tester {
  max-width: 560px;
  margin: 0 auto;
  padding: 32px 24px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
h1 { margin: 0; font-size: clamp(24px, 5vw, 34px); }
.hint { margin: 0; color: #0e7490; }
textarea {
  width: 100%;
  font: inherit;
  padding: 14px;
  border: 2px solid #a5f3fc;
  border-radius: 14px;
  resize: vertical;
  background: white;
}
button {
  align-self: flex-start;
  font-size: 17px;
  padding: 12px 24px;
  border: 0;
  border-radius: 999px;
  background: #0891b2;
  color: white;
  cursor: pointer;
}
button:hover { background: #0e7490; }
.reply {
  background: white;
  border-radius: 16px;
  padding: 18px;
  border: 2px solid #cffafe;
}
.reply h2 { margin: 0 0 8px; font-size: 16px; color: #0e7490; }
.reply p { margin: 0; line-height: 1.6; }`,
  js: `const rules = [
  { match: /story/i, reply: "Once upon a time, a brave kid built a robot that loved pancakes. They shared breakfast with the whole town." },
  { match: /joke/i, reply: "Why did the computer go to the doctor? It had a virus! 🤒" },
  { match: /poem/i, reply: "Stars are little windows, glowing in the night, whispering to dreamers, till the morning light." },
  { match: /help/i, reply: "Try asking for a story, a joke, or a poem. Then change the words and see what happens." }
];

const input = document.getElementById("prompt");
const output = document.getElementById("output");

document.getElementById("send").addEventListener("click", function () {
  const prompt = input.value.trim();
  if (!prompt) {
    output.textContent = "Type a prompt first, then press Send.";
    return;
  }
  let answer = "I do not know that one yet. Try adding the word story, joke, or poem.";
  for (const rule of rules) {
    if (rule.match.test(prompt)) {
      answer = rule.reply;
      break;
    }
  }
  output.textContent = answer;
  console.log("Prompt:", prompt);
  console.log("Reply:", answer);
});`,
};

export const miniChatbot: ProjectFiles = {
  html: `<main class="chat">
  <header>
    <span class="bot">🤖</span>
    <div>
      <h1>Bitty Bot</h1>
      <p>Your rule-based chat buddy</p>
    </div>
  </header>
  <div id="messages" class="messages" aria-live="polite">
    <div class="msg bot">Hi! I am Bitty Bot. Ask me about space, pizza, or how I work.</div>
  </div>
  <form id="form" class="composer">
    <input id="input" autocomplete="off" placeholder="Say something..." aria-label="Your message" />
    <button type="submit">Send</button>
  </form>
</main>`,
  css: `* { box-sizing: border-box; }
body { margin: 0; font-family: system-ui, sans-serif; background: #fdf4ff; color: #581c87; }
.chat {
  max-width: 520px;
  margin: 0 auto;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  padding: 20px;
  gap: 14px;
}
header { display: flex; align-items: center; gap: 12px; }
.bot { font-size: 40px; }
header h1 { margin: 0; font-size: 22px; }
header p { margin: 0; color: #a21caf; font-size: 13px; }
.messages {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 10px;
  overflow-y: auto;
  padding: 8px 0;
}
.msg { padding: 12px 16px; border-radius: 16px; max-width: 80%; line-height: 1.5; }
.msg.bot { background: #f3e8ff; align-self: flex-start; }
.msg.user { background: #a21caf; color: white; align-self: flex-end; }
.composer { display: flex; gap: 8px; }
.composer input {
  flex: 1;
  font: inherit;
  padding: 14px;
  border: 2px solid #f0abfc;
  border-radius: 14px;
  background: white;
}
.composer button {
  font-size: 16px;
  padding: 0 22px;
  border: 0;
  border-radius: 14px;
  background: #a21caf;
  color: white;
  cursor: pointer;
}`,
  js: `const replies = [
  { match: /space|moon|star/i, reply: "Space is huge! The Moon is about 384,400 km away. 🌙" },
  { match: /pizza/i, reply: "Pizza is my favourite data. 🍕 Have you tried pineapple?" },
  { match: /how|work|robot/i, reply: "I follow simple rules: I look for keywords and pick a reply. No internet needed!" },
  { match: /hello|hi|hey/i, reply: "Hello, friend! What should we talk about?" }
];

const messages = document.getElementById("messages");
const form = document.getElementById("form");
const input = document.getElementById("input");

function addMessage(text, who) {
  const el = document.createElement("div");
  el.className = "msg " + who;
  el.textContent = text;
  messages.appendChild(el);
  messages.scrollTop = messages.scrollHeight;
}

function replyTo(text) {
  for (const rule of replies) {
    if (rule.match.test(text)) return rule.reply;
  }
  return "Cool! Tell me more, or ask about space, pizza, or how I work.";
}

form.addEventListener("submit", function (event) {
  event.preventDefault();
  const text = input.value.trim();
  if (!text) return;
  addMessage(text, "user");
  const answer = replyTo(text);
  addMessage(answer, "bot");
  console.log("User:", text);
  console.log("Bitty Bot:", answer);
  input.value = "";
});`,
};

// --- Explorer platformer generator (canvas-arcade only) --------------------
// Kept behind this one template so the Explorer knob panel can never render
// another template's controls (see TemplateBuilder.tsx).

interface ExplorerRules {
  jump: boolean;
  coins: boolean;
  walls: boolean;
}

interface ExplorerOptions {
  background: string;
  character: string;
  speed: number;
  gravity: number;
  size: number;
  rules: ExplorerRules;
}

const defaultExplorerOptions: ExplorerOptions = {
  background: "#1e293b",
  character: "🐸",
  speed: 5,
  gravity: 6,
  size: 40,
  rules: { jump: true, coins: true, walls: false },
};

const EXPLORER_BACKGROUNDS = [
  { label: "Deep space", value: "#1e293b" },
  { label: "Ocean", value: "#0c4a6e" },
  { label: "Forest", value: "#14532d" },
  { label: "Sunset", value: "#7c2d12" },
  { label: "Candy", value: "#831843" },
];

const EXPLORER_CHARACTERS = ["🐸", "🚀", "🐱", "🦄", "🤖", "🐢"];

function explorerTemplate(options: ExplorerOptions): ProjectFiles {
  const { background, character, speed, gravity, size, rules } = options;
  const moveSpeed = (speed / 2).toFixed(1);
  const grav = ((gravity / 10) * 0.6).toFixed(2);

  const html = `<canvas id="stage" width="480" height="320"></canvas>
<p class="tip">Use the arrow keys${rules.jump ? " · press Space to jump" : ""}</p>`;

  const css = `* { box-sizing: border-box; }
body {
  margin: 0;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  background: ${background};
  font-family: system-ui, sans-serif;
}
canvas { border-radius: 18px; background: rgba(255, 255, 255, 0.06); }
.tip { color: rgba(255, 255, 255, 0.8); margin: 0; font-weight: 600; }`;

  const js = `const canvas = document.getElementById("stage");
const ctx = canvas.getContext("2d");
const player = { x: 220, y: 240, vy: 0, w: ${size}, h: ${size} };
const speed = ${moveSpeed};
const gravity = ${grav};
const groundY = canvas.height - 40;
let onGround = true;
let score = 0;
const coins = [];
const keys = {};

function spawnCoin() {
  coins.push({
    x: 30 + Math.random() * (canvas.width - 60),
    y: 40 + Math.random() * (groundY - 120)
  });
}
${rules.coins ? "for (let i = 0; i < 4; i = i + 1) { spawnCoin(); }" : ""}

window.addEventListener("keydown", function (e) {
  keys[e.key] = true;
${rules.jump
      ? `  if (e.key === " " || e.key === "ArrowUp") {
    if (onGround) {
      player.vy = -Math.sqrt(2 * gravity * 150);
      onGround = false;
    }
    e.preventDefault();
  }`
      : ""}
});
window.addEventListener("keyup", function (e) { keys[e.key] = false; });

function update() {
  if (keys["ArrowLeft"] || keys["a"]) player.x -= speed;
  if (keys["ArrowRight"] || keys["d"]) player.x += speed;
  player.vy += gravity;
  player.y += player.vy;
  if (player.y + player.h >= groundY) {
    player.y = groundY - player.h;
    player.vy = 0;
    onGround = true;
  }
  if (${rules.walls}) {
    player.x = Math.max(0, Math.min(canvas.width - player.w, player.x));
  } else {
    if (player.x < -player.w) player.x = canvas.width;
    if (player.x > canvas.width) player.x = -player.w;
  }
${rules.coins
      ? `  for (let i = coins.length - 1; i >= 0; i = i - 1) {
    const c = coins[i];
    const nearX = Math.abs(player.x + player.w / 2 - c.x) < player.w / 2 + 10;
    const nearY = Math.abs(player.y + player.h / 2 - c.y) < player.h / 2 + 10;
    if (nearX && nearY) {
      coins.splice(i, 1);
      score = score + 1;
      spawnCoin();
    }
  }`
      : ""}
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "rgba(0, 0, 0, 0.25)";
  ctx.fillRect(0, groundY, canvas.width, canvas.height - groundY);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = player.w + "px serif";
  ctx.fillText(${JSON.stringify(character)}, player.x + player.w / 2, player.y + player.h / 2);
${rules.coins
      ? `  ctx.font = "20px serif";
  for (const c of coins) {
    ctx.fillText("🪙", c.x, c.y);
  }`
      : ""}
  ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
  ctx.textAlign = "left";
  ctx.font = "bold 18px system-ui, sans-serif";
  ctx.fillText("Score: " + score, 16, 28);
}

function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}
loop();
console.log("Explorer game started with", ${JSON.stringify(character)}, "!");`;

  return { html, css, js };
}

/** Map the generic knob values back onto the platformer's typed options. */
function explorerValuesToOptions(
  values: Record<string, string | number | boolean>,
): ExplorerOptions {
  return {
    background: String(values.background ?? defaultExplorerOptions.background),
    character: String(values.character ?? defaultExplorerOptions.character),
    speed: Number(values.speed ?? defaultExplorerOptions.speed),
    gravity: Number(values.gravity ?? defaultExplorerOptions.gravity),
    size: Number(values.size ?? defaultExplorerOptions.size),
    rules: {
      jump: Boolean(values.jump ?? defaultExplorerOptions.rules.jump),
      coins: Boolean(values.coins ?? defaultExplorerOptions.rules.coins),
      walls: Boolean(values.walls ?? defaultExplorerOptions.rules.walls),
    },
  };
}

// --- Bundle A: Explorer Confidence (one finger, zero typing) ---------------

const SILLY_SOUND_DEFAULTS = {
  soundSet: "boing",
  padCount: "6",
  theme: "candy",
  echo: false,
};

function sillySoundMachineFiles(
  values: Record<string, string | number | boolean>,
): ProjectFiles {
  const soundSet = String(values.soundSet ?? "boing");
  const padCount = Math.max(1, Number(values.padCount ?? 6));
  const theme = String(values.theme ?? "candy");
  const echo = Boolean(values.echo ?? false);
  const palettes: Record<
    string,
    { bg: string; text: string; hue: number; sat: number; light: number }
  > = {
    candy: { bg: "#fdf2f8", text: "#831843", hue: 330, sat: 85, light: 72 },
    space: { bg: "#0b1026", text: "#e0e7ff", hue: 245, sat: 80, light: 62 },
    forest: { bg: "#ecfdf5", text: "#065f46", hue: 150, sat: 60, light: 55 },
  };
  const p = palettes[theme] ?? palettes.candy;

  const html = `<main class="machine">
  <h1>Silly Sound Machine</h1>
  <div id="board" class="board" role="group" aria-label="Sound pads"></div>
  <p class="hint">Tap a pad. Tap it again!</p>
</main>`;

  const css = `* { box-sizing: border-box; }
body { margin: 0; font-family: system-ui, sans-serif; background: ${p.bg}; color: ${p.text}; }
.machine { min-height: 100vh; display: flex; flex-direction: column; gap: 14px; align-items: center; justify-content: center; padding: 20px; }
h1 { margin: 0; font-size: clamp(20px, 4vw, 30px); }
.board { display: grid; grid-template-columns: repeat(3, minmax(72px, 1fr)); gap: 12px; width: min(560px, 100%); }
@media (max-width: 420px) { .board { grid-template-columns: repeat(2, 1fr); } }
.pad { min-height: 96px; border: 0; border-radius: 20px; font-size: clamp(15px, 3vw, 20px); font-weight: 800; color: #1f2937; cursor: pointer; transition: transform 90ms ease, box-shadow 90ms ease; box-shadow: 0 6px 0 rgba(0,0,0,0.18); }
.pad.hit { transform: scale(0.93); box-shadow: 0 2px 0 rgba(0,0,0,0.2); }
.hint { margin: 0; font-weight: 700; opacity: 0.8; }
@media (prefers-reduced-motion: reduce) { .pad { transition: none; } .pad.hit { transform: none; filter: brightness(1.25); } }`;

  const js = `var K = window.KIDLAB || {};
var NOTES = {
  boing: [262, 294, 330, 349, 392, 440, 494, 523, 587],
  bloop: [196, 220, 247, 262, 294, 330, 349, 392, 440],
  chime: [523, 587, 659, 698, 784, 880, 988, 1047, 1175],
  zap: [130, 147, 165, 175, 196, 220, 247, 262, 294]
};
var LABELS = ["BOING", "WHEE", "DRIP", "ZAP", "POP", "BRRR", "ZOOM", "PING", "HONK"];
var soundSet = ${JSON.stringify(soundSet)};
var count = ${padCount};
var echo = ${echo ? "true" : "false"};
var hue = ${p.hue};
var sat = ${p.sat};
var light = ${p.light};
var freqs = NOTES[soundSet] || NOTES.boing;
var pads = [];
for (var i = 0; i < count; i = i + 1) {
  pads.push({ label: LABELS[i % LABELS.length], freq: freqs[i % freqs.length] });
}
var board = document.getElementById("board");
function tap(event) {
  var btn = event.currentTarget;
  var pad = pads[Number(btn.getAttribute("data-index"))];
  btn.classList.add("hit");
  setTimeout(function () { btn.classList.remove("hit"); }, 160);
  if (K.soundOn && K.unlockAudio) K.unlockAudio();
  if (K.tone) K.tone(pad.freq, 180, "triangle");
  if (echo && K.tone) {
    setTimeout(function () { K.tone(pad.freq * 1.5, 150, "sine"); }, 140);
  }
}
for (var j = 0; j < pads.length; j = j + 1) {
  var button = document.createElement("button");
  button.type = "button";
  button.className = "pad";
  button.textContent = pads[j].label;
  button.setAttribute("data-index", String(j));
  button.setAttribute("aria-label", pads[j].label + " sound");
  button.style.background = "hsl(" + (hue + j * 22) + " " + sat + "% " + light + "%)";
  button.addEventListener("pointerdown", tap);
  board.appendChild(button);
}
console.log("Sound machine ready with " + pads.length + " pads.");`;

  return { html, css, js };
}

const sillySoundMachine = sillySoundMachineFiles(SILLY_SOUND_DEFAULTS);

const TAP_PET_DEFAULTS = {
  pet: "🐱",
  reaction: "hearts",
  squeak: true,
  sleepy: true,
};

function tapPetFiles(values: Record<string, string | number | boolean>): ProjectFiles {
  const pet = String(values.pet ?? "🐱");
  const reaction = String(values.reaction ?? "hearts");
  const squeak = Boolean(values.squeak ?? true);
  const sleepy = Boolean(values.sleepy ?? true);

  const html = `<main class="pet-stage">
  <h1>Tap Pet</h1>
  <button id="pet" class="pet" type="button" aria-label="Tap your pet">${pet}</button>
  <p id="mood" class="mood" aria-live="polite">Happy to see you!</p>
  <p class="count">Taps: <span id="count">0</span></p>
</main>`;

  const css = `* { box-sizing: border-box; }
body { margin: 0; min-height: 100vh; font-family: system-ui, sans-serif; background: linear-gradient(#fef3c7, #fce7f3); color: #7c2d12; }
.pet-stage { min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; padding: 24px; text-align: center; }
h1 { margin: 0; font-size: clamp(20px, 4vw, 30px); }
.pet { font-size: clamp(96px, 26vw, 180px); line-height: 1; background: none; border: 0; cursor: pointer; transition: transform 140ms ease; filter: drop-shadow(0 10px 18px rgba(0,0,0,0.15)); }
.pet.pop { transform: scale(1.12, 0.9); }
.pet.sleepy { filter: grayscale(0.6) drop-shadow(0 6px 10px rgba(0,0,0,0.1)); transform: translateY(8px); }
.mood { font-size: 20px; font-weight: 800; margin: 0; }
.count { margin: 0; font-weight: 700; color: #9a3412; }
.float { position: fixed; transform: translate(-50%, -50%); font-size: 28px; pointer-events: none; animation: rise 900ms ease-out forwards; }
@keyframes rise { from { opacity: 1; margin-top: 0; } to { opacity: 0; margin-top: -90px; } }
@media (prefers-reduced-motion: reduce) { .pet { transition: none; } .pet.pop { transform: none; filter: brightness(1.3) drop-shadow(0 10px 18px rgba(0,0,0,0.15)); } .float { display: none; } }`;

  const js = `var K = window.KIDLAB || {};
var petEl = document.getElementById("pet");
var moodEl = document.getElementById("mood");
var countEl = document.getElementById("count");
var reaction = ${JSON.stringify(reaction)};
var squeak = ${squeak ? "true" : "false"};
var sleepy = ${sleepy ? "true" : "false"};
var reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
var GLYPH = { hearts: "💖", stars: "⭐", bubbles: "🫧", confetti: "🎉" };
var mood = 2;
var taps = 0;
var lastTap = Date.now();
function render() {
  if (mood <= 0) {
    petEl.classList.add("sleepy");
    moodEl.textContent = "Zzz… tap me!";
  } else {
    petEl.classList.remove("sleepy");
    moodEl.textContent = mood >= 4 ? "So happy!" : "Happy to see you!";
  }
  countEl.textContent = String(taps);
}
function spawn(kind) {
  var glyph = GLYPH[kind] || GLYPH.hearts;
  var rect = petEl.getBoundingClientRect();
  for (var i = 0; i < 3; i = i + 1) {
    (function (index) {
      var el = document.createElement("span");
      el.className = "float";
      el.textContent = glyph;
      el.style.left = (rect.left + rect.width / 2 + (index - 1) * 26) + "px";
      el.style.top = (rect.top + rect.height / 2) + "px";
      document.body.appendChild(el);
      el.addEventListener("animationend", function () { el.remove(); });
    })(i);
  }
}
function tap() {
  lastTap = Date.now();
  taps = taps + 1;
  mood = Math.min(5, mood + 1);
  if (K.soundOn && K.unlockAudio) K.unlockAudio();
  if (squeak && K.tone) K.tone(720 + mood * 40, 120, "sine");
  if (!reduce) {
    petEl.classList.add("pop");
    setTimeout(function () { petEl.classList.remove("pop"); }, 220);
    spawn(reaction);
  }
  render();
}
if (sleepy) {
  setInterval(function () {
    if (mood > 0 && Date.now() - lastTap > 10000) { mood = 0; render(); }
  }, 500);
}
petEl.addEventListener("pointerdown", tap);
render();
console.log("Tap pet ready.");`;

  return { html, css, js };
}

const tapPet = tapPetFiles(TAP_PET_DEFAULTS);

const POP_BUBBLES_DEFAULTS = {
  spawnSpeed: 4,
  bubbleSize: 40,
  colourSet: "sea",
  speedsUp: true,
  sound: true,
};

function popTheBubblesFiles(
  values: Record<string, string | number | boolean>,
): ProjectFiles {
  const spawnSpeed = Math.min(10, Math.max(1, Number(values.spawnSpeed ?? 4)));
  const bubbleSize = Math.min(64, Math.max(24, Number(values.bubbleSize ?? 40)));
  const colourSet = String(values.colourSet ?? "sea");
  const speedsUp = Boolean(values.speedsUp ?? true);
  const sound = Boolean(values.sound ?? true);
  const palettes: Record<string, { hues: number[]; sat: number }> = {
    sea: { hues: [188, 199, 210, 172], sat: 80 },
    candy: { hues: [320, 340, 12, 285], sat: 85 },
    mono: { hues: [210], sat: 0 },
  };
  const palette = palettes[colourSet] ?? palettes.sea;
  const spawnMs = 1400 - spawnSpeed * 100;

  const html = `<main class="game">
  <canvas id="scene"></canvas>
  <div class="hud">
    <span>Popped: <strong id="score">0</strong></span>
    <span>Escaped: <strong id="escaped">0</strong></span>
  </div>
  <p class="hint">Tap the bubbles!</p>
</main>`;

  const css = `* { box-sizing: border-box; }
body { margin: 0; min-height: 100vh; overflow: hidden; font-family: system-ui, sans-serif; background: linear-gradient(#e0f2fe, #fef9c3); color: #0c4a6e; }
.game { position: relative; min-height: 100vh; }
canvas { display: block; width: 100%; height: 100vh; touch-action: manipulation; }
.hud { position: fixed; inset: 0 0 auto 0; display: flex; justify-content: space-between; gap: 12px; padding: 12px 16px; font-size: 18px; font-weight: 800; pointer-events: none; }
.hint { position: fixed; inset: auto 0 16px 0; text-align: center; margin: 0; font-weight: 700; opacity: 0.75; pointer-events: none; }`;

  const js = `var K = window.KIDLAB || {};
var canvas = document.getElementById("scene");
var ctx = canvas.getContext("2d");
var scoreEl = document.getElementById("score");
var escapedEl = document.getElementById("escaped");
var baseMs = ${spawnMs};
var bubbleR = ${bubbleSize} / 2;
var HUES = ${JSON.stringify(palette.hues)};
var SAT = ${palette.sat};
var speedUp = ${speedsUp ? "true" : "false"};
var sound = ${sound ? "true" : "false"};
var reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
var bubbles = [];
var score = 0;
var escaped = 0;
var spawnMs = baseMs;
var spawnTimer = null;
function size() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
size();
window.addEventListener("resize", size);
function spawn() {
  var r = bubbleR * (0.8 + Math.random() * 0.5);
  bubbles.push({
    x: r + Math.random() * (canvas.width - r * 2),
    y: reduce ? canvas.height * (0.15 + Math.random() * 0.7) : canvas.height + r,
    r: r,
    vy: reduce ? 0 : 0.6 + Math.random() * 1.2,
    life: 1,
    hue: HUES[Math.floor(Math.random() * HUES.length)]
  });
}
function resetSpawner() {
  if (spawnTimer) clearInterval(spawnTimer);
  spawnTimer = setInterval(spawn, spawnMs);
}
function countEscaped() {
  escaped = escaped + 1;
  escapedEl.textContent = String(escaped);
}
function popAt(x, y) {
  for (var i = bubbles.length - 1; i >= 0; i = i - 1) {
    var b = bubbles[i];
    var dx = x - b.x;
    var dy = y - b.y;
    if (Math.sqrt(dx * dx + dy * dy) <= b.r + 14) {
      bubbles.splice(i, 1);
      score = score + 1;
      scoreEl.textContent = String(score);
      if (sound && K.soundOn && K.tone) K.tone(520 + score * 20, 90, "sine");
      if (speedUp && score % 10 === 0 && spawnMs > 250) {
        spawnMs = Math.max(250, spawnMs - 120);
        resetSpawner();
      }
      return;
    }
  }
}
canvas.addEventListener("pointerdown", function (e) {
  var rect = canvas.getBoundingClientRect();
  popAt(e.clientX - rect.left, e.clientY - rect.top);
});
function loop() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (var i = bubbles.length - 1; i >= 0; i = i - 1) {
    var b = bubbles[i];
    if (reduce) {
      b.life = b.life - 0.003;
      if (b.life <= 0) { bubbles.splice(i, 1); countEscaped(); continue; }
    } else {
      b.y = b.y - b.vy;
      if (b.y < -b.r) { bubbles.splice(i, 1); countEscaped(); continue; }
    }
    ctx.globalAlpha = reduce ? Math.max(0, b.life) * 0.9 : 0.85;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fillStyle = "hsl(" + b.hue + " " + SAT + "% 70%)";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(255,255,255,0.8)";
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  requestAnimationFrame(loop);
}
resetSpawner();
loop();
console.log("Bubble game ready.");`;

  return { html, css, js };
}

const popTheBubbles = popTheBubblesFiles(POP_BUBBLES_DEFAULTS);

const DRESS_UP_DEFAULTS = {
  base: "kid",
  wardrobe: "space",
  showHair: true,
  showTop: true,
  showBottom: true,
  showShoes: true,
  showFace: true,
  surprise: true,
};

function dressUpDollFiles(values: Record<string, string | number | boolean>): ProjectFiles {
  const base = String(values.base ?? "kid");
  const wardrobe = String(values.wardrobe ?? "space");
  const show = {
    hair: Boolean(values.showHair ?? true),
    top: Boolean(values.showTop ?? true),
    bottom: Boolean(values.showBottom ?? true),
    shoes: Boolean(values.showShoes ?? true),
    face: Boolean(values.showFace ?? true),
  };
  const surprise = Boolean(values.surprise ?? true);
  const baseBg: Record<string, string> = {
    kid: "#fef3c7",
    cat: "#fde68a",
    robot: "#e0e7ff",
  };

  const html = `<main class="studio">
  <h1>Dress-Up Doll</h1>
  <div id="doll" class="doll" aria-live="polite"></div>
  <div id="controls" class="controls"></div>
  <button id="surprise" class="surprise" type="button">Surprise me!</button>
</main>`;

  const css = `* { box-sizing: border-box; }
body { margin: 0; min-height: 100vh; font-family: system-ui, sans-serif; background: ${baseBg[base] ?? baseBg.kid}; color: #3b2a99; }
.studio { min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 20px; }
h1 { margin: 0; font-size: clamp(20px, 4vw, 30px); }
.doll { display: flex; flex-direction: column; align-items: center; font-size: clamp(48px, 12vw, 84px); line-height: 1; min-height: 220px; }
.doll.bump { animation: bump 220ms ease; }
@keyframes bump { 50% { transform: scale(1.06); } }
.controls { display: flex; flex-direction: column; gap: 8px; width: min(520px, 100%); }
.row { display: flex; align-items: center; gap: 10px; }
.row .name { flex: 1; text-align: center; font-weight: 800; font-size: 17px; }
.row button { min-width: 56px; min-height: 56px; border: 0; border-radius: 16px; background: #c7d2fe; color: #312e81; font-size: 24px; font-weight: 800; cursor: pointer; }
.surprise { min-height: 56px; padding: 0 22px; border: 0; border-radius: 16px; background: #a78bfa; color: white; font-size: 18px; font-weight: 800; cursor: pointer; }
@media (prefers-reduced-motion: reduce) { .doll.bump { animation: none; } }`;

  const js = `var K = window.KIDLAB || {};
var WARDROBES = {
  space: {
    hair: ["👩‍🚀", "👽", "🤖", "🧑‍🚀"],
    top: ["👕", "🦺", "🥼", "🧥"],
    bottom: ["👖", "🩳", "👗", "🩱"],
    shoes: ["👟", "🥾", "👢", "🩴"]
  },
  animals: {
    hair: ["🐱", "🐶", "🦊", "🐼"],
    top: ["🦺", "👕", "🎽", "🧥"],
    bottom: ["🩳", "👖", "🩱", "👗"],
    shoes: ["🐾", "👟", "🥾", "🩴"]
  },
  fantasy: {
    hair: ["🧝", "🧚", "🦄", "🧜"],
    top: ["👗", "🧥", "🥻", "👘"],
    bottom: ["👖", "🩳", "👗", "🩰"],
    shoes: ["🥿", "👠", "🥾", "👟"]
  },
  food: {
    hair: ["🍓", "🍦", "🍩", "🍪"],
    top: ["🍕", "🌮", "🍔", "🥗"],
    bottom: ["🍟", "🥨", "🧁", "🍰"],
    shoes: ["🍬", "🍭", "🧦", "🍫"]
  }
};
var BASES = {
  kid: { face: ["😊", "😄", "😎", "🥳"] },
  cat: { face: ["🐱", "😺", "😸", "😻"] },
  robot: { face: ["🤖", "👾", "🦾", "🛸"] }
};
var wardrobe = WARDROBES[${JSON.stringify(wardrobe)}] || WARDROBES.space;
var base = BASES[${JSON.stringify(base)}] || BASES.kid;
var SHOW = { hair: ${show.hair ? "true" : "false"}, top: ${show.top ? "true" : "false"}, bottom: ${show.bottom ? "true" : "false"}, shoes: ${show.shoes ? "true" : "false"}, face: ${show.face ? "true" : "false"} };
var ORDER = ["hair", "face", "top", "bottom", "shoes"];
var LABELS = { hair: "Hair", face: "Face", top: "Top", bottom: "Bottom", shoes: "Shoes" };
var lists = { hair: wardrobe.hair, top: wardrobe.top, bottom: wardrobe.bottom, shoes: wardrobe.shoes, face: base.face };
var index = { hair: 0, top: 0, bottom: 0, shoes: 0, face: 0 };
var doll = document.getElementById("doll");
var controls = document.getElementById("controls");
var reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
function render() {
  var markup = "";
  for (var i = 0; i < ORDER.length; i = i + 1) {
    var layer = ORDER[i];
    if (!SHOW[layer]) continue;
    var list = lists[layer];
    markup += '<div class="layer">' + list[index[layer] % list.length] + '</div>';
  }
  doll.innerHTML = markup;
}
function bump() {
  if (reduce) return;
  doll.classList.add("bump");
  setTimeout(function () { doll.classList.remove("bump"); }, 220);
}
function step(layer, dir) {
  var list = lists[layer];
  index[layer] = (index[layer] + dir + list.length) % list.length;
  bump();
  render();
}
function makeRow(layer) {
  var row = document.createElement("div");
  row.className = "row";
  var left = document.createElement("button");
  left.type = "button";
  left.textContent = "←";
  left.setAttribute("aria-label", "Previous " + LABELS[layer]);
  left.addEventListener("click", function () { step(layer, -1); });
  var name = document.createElement("span");
  name.className = "name";
  name.textContent = LABELS[layer];
  var right = document.createElement("button");
  right.type = "button";
  right.textContent = "→";
  right.setAttribute("aria-label", "Next " + LABELS[layer]);
  right.addEventListener("click", function () { step(layer, 1); });
  row.appendChild(left);
  row.appendChild(name);
  row.appendChild(right);
  controls.appendChild(row);
}
for (var j = 0; j < ORDER.length; j = j + 1) {
  if (SHOW[ORDER[j]]) makeRow(ORDER[j]);
}
var surpriseBtn = document.getElementById("surprise");
if (${surprise ? "true" : "false"}) {
  surpriseBtn.addEventListener("click", function () {
    for (var i = 0; i < ORDER.length; i = i + 1) {
      var layer = ORDER[i];
      index[layer] = K.rand ? K.rand(lists[layer].length) : Math.floor(Math.random() * lists[layer].length);
    }
    bump();
    render();
  });
} else {
  surpriseBtn.style.display = "none";
}
render();
console.log("Dress-up ready.");`;

  return { html, css, js };
}

const dressUpDoll = dressUpDollFiles(DRESS_UP_DEFAULTS);

const STICKER_SCENE_DEFAULTS = {
  scene: "sky",
  tray: "space",
  stickerSize: 48,
  allowRepeats: true,
};

function stickerSceneFiles(values: Record<string, string | number | boolean>): ProjectFiles {
  const scene = String(values.scene ?? "sky");
  const tray = String(values.tray ?? "space");
  const stickerSize = Math.min(72, Math.max(24, Number(values.stickerSize ?? 48)));
  const allowRepeats = Boolean(values.allowRepeats ?? true);

  const html = `<main class="wrap">
  <header class="bar">
    <div id="tray" class="tray" role="group" aria-label="Stickers"></div>
    <div class="tools">
      <button id="eraser" class="tool" type="button" aria-pressed="false">🧽 Erase</button>
      <button id="clear" class="tool" type="button">🧹 Clear</button>
    </div>
  </header>
  <div id="scene" class="scene" role="application" aria-label="Sticker scene"></div>
</main>`;

  const css = `* { box-sizing: border-box; }
body { margin: 0; min-height: 100vh; font-family: system-ui, sans-serif; color: #1e293b; }
.wrap { min-height: 100vh; display: flex; flex-direction: column; }
.bar { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 10px 14px; background: rgba(255,255,255,0.85); border-bottom: 2px solid rgba(0,0,0,0.08); }
.tray { display: flex; flex-wrap: wrap; gap: 6px; flex: 1; }
.sticker-btn { min-width: 48px; min-height: 48px; border: 2px solid transparent; border-radius: 14px; background: #f1f5f9; font-size: 26px; cursor: pointer; }
.sticker-btn.chosen { border-color: #6366f1; background: #e0e7ff; }
.tools { display: flex; gap: 6px; }
.tool { min-height: 48px; padding: 0 14px; border: 2px solid #cbd5e1; border-radius: 14px; background: white; font-size: 16px; font-weight: 800; cursor: pointer; }
.tool.on { border-color: #f59e0b; background: #fef3c7; }
.scene { position: relative; flex: 1; min-height: 60vh; overflow: hidden; cursor: crosshair; }
.sticker { position: absolute; line-height: 1; user-select: none; }
@media (prefers-reduced-motion: reduce) { .sticker { transition: none; } }`;

  const js = `var K = window.KIDLAB || {};
var TRAYS = {
  space: ["⭐", "🌈", "🚀", "🪐", "🛸", "🌙"],
  sea: ["🐟", "🐠", "🐙", "🦀", "🐚", "🫧"],
  sweets: ["🍩", "🍪", "🧁", "🍭", "🍬", "🍫"],
  bugs: ["🐞", "🦋", "🐝", "🐌", "🦗", "🐛"]
};
var SCENES = {
  sky: "linear-gradient(#bae6fd, #e0f2fe)",
  beach: "linear-gradient(#fde68a, #7dd3fc)",
  room: "linear-gradient(#fbcfe8, #fef3c7)",
  space: "radial-gradient(circle at 50% 30%, #312e81, #020617)"
};
var trayList = TRAYS[${JSON.stringify(tray)}] || TRAYS.space;
var size = ${stickerSize};
var allowRepeats = ${allowRepeats ? "true" : "false"};
var stickers = [];
var used = {};
var current = trayList[0];
var eraseMode = false;
var scene = document.getElementById("scene");
var tray = document.getElementById("tray");
var eraser = document.getElementById("eraser");
var clearBtn = document.getElementById("clear");
scene.style.background = SCENES[${JSON.stringify(scene)}] || SCENES.sky;
function renderStickers() {
  var old = scene.querySelectorAll(".sticker");
  for (var i = 0; i < old.length; i = i + 1) old[i].remove();
  for (var j = 0; j < stickers.length; j = j + 1) {
    (function (sticker, idx) {
      var el = document.createElement("span");
      el.className = "sticker";
      el.textContent = sticker.emoji;
      el.setAttribute("data-index", String(idx));
      el.style.left = sticker.x + "%";
      el.style.top = sticker.y + "%";
      el.style.fontSize = sticker.size + "px";
      el.style.transform = "translate(-50%, -50%) rotate(" + sticker.rot + "deg)";
      el.addEventListener("pointerdown", function (event) {
        event.stopPropagation();
        if (!eraseMode) return;
        stickers.splice(Number(event.currentTarget.getAttribute("data-index")), 1);
        renderStickers();
      });
      scene.appendChild(el);
    })(stickers[j], j);
  }
}
function buildTray() {
  tray.innerHTML = "";
  for (var i = 0; i < trayList.length; i = i + 1) {
    (function (emoji) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sticker-btn" + (current === emoji ? " chosen" : "");
      btn.textContent = emoji;
      btn.setAttribute("aria-label", "Sticker " + emoji);
      btn.disabled = !allowRepeats && !!used[emoji];
      btn.addEventListener("click", function () {
        current = emoji;
        eraseMode = false;
        updateErase();
        buildTray();
      });
      tray.appendChild(btn);
    })(trayList[i]);
  }
}
function updateErase() {
  eraser.setAttribute("aria-pressed", String(eraseMode));
  eraser.classList.toggle("on", eraseMode);
}
function stamp(event) {
  if (eraseMode) return;
  if (!allowRepeats && used[current]) return;
  var rect = scene.getBoundingClientRect();
  var x = ((event.clientX - rect.left) / rect.width) * 100;
  var y = ((event.clientY - rect.top) / rect.height) * 100;
  var spin = (K.rand ? K.rand(41) : Math.floor(Math.random() * 41)) - 20;
  stickers.push({ emoji: current, x: x, y: y, rot: spin, size: size });
  if (!allowRepeats) used[current] = true;
  renderStickers();
  buildTray();
}
scene.addEventListener("pointerdown", stamp);
eraser.addEventListener("click", function () { eraseMode = !eraseMode; updateErase(); });
clearBtn.addEventListener("click", function () {
  stickers = [];
  used = {};
  renderStickers();
  buildTray();
});
buildTray();
renderStickers();
console.log("Sticker scene ready.");`;

  return { html, css, js };
}

const stickerScene = stickerSceneFiles(STICKER_SCENE_DEFAULTS);

// --- Bundle C: Curriculum Alignment ---------------------------------------

const WEATHER_WINDOW_DEFAULTS = {
  animal: "🐱",
  palette: "day",
  fifthState: "none",
  captions: true,
};

function weatherWindowFiles(values: Record<string, string | number | boolean>): ProjectFiles {
  const animal = String(values.animal ?? "🐱");
  const palette = String(values.palette ?? "day");
  const fifthState = String(values.fifthState ?? "none");
  const captions = Boolean(values.captions ?? true);

  const html = `<main class="window">
  <div id="scene" class="scene palette-${palette} weather-sun">
    <div class="weather-layer" aria-hidden="true"></div>
    <div id="pet" class="pet">${animal}</div>
    <div id="prop" class="prop"></div>
  </div>
  <p id="caption" class="caption" aria-live="polite"></p>
  <div id="buttons" class="buttons" role="group" aria-label="Weather"></div>
</main>`;

  const css = `* { box-sizing: border-box; }
body { margin: 0; min-height: 100vh; font-family: system-ui, sans-serif; background: #f8fafc; color: #1e293b; }
.window { min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; padding: 20px; }
.scene { position: relative; width: min(560px, 100%); height: 300px; border-radius: 24px; overflow: hidden; border: 6px solid #e2e8f0; background: linear-gradient(var(--sky1), var(--sky2)); transition: background 300ms ease; }
.weather-sun { --sky1: #bae6fd; --sky2: #fef9c3; }
.weather-rain { --sky1: #94a3b8; --sky2: #cbd5e1; }
.weather-snow { --sky1: #dbeafe; --sky2: #f8fafc; }
.weather-storm { --sky1: #334155; --sky2: #64748b; }
.weather-wind { --sky1: #bfdbfe; --sky2: #e0f2fe; }
.weather-rainbow { --sky1: #fbcfe8; --sky2: #bfdbfe; }
.palette-dusk { filter: brightness(0.75) saturate(1.15); }
.palette-snow { filter: brightness(1.08) saturate(0.6); }
.weather-layer { position: absolute; inset: 0; pointer-events: none; }
.weather-rain .weather-layer { background-image: repeating-linear-gradient(100deg, transparent 0 12px, rgba(59,130,246,0.45) 12px 14px); animation: fall 0.8s linear infinite; }
.weather-snow .weather-layer { background-image: radial-gradient(circle, rgba(255,255,255,0.95) 2px, transparent 3px); background-size: 26px 26px; animation: fall 4s linear infinite; }
.weather-wind .weather-layer { background-image: repeating-linear-gradient(90deg, transparent 0 40px, rgba(255,255,255,0.5) 40px 58px); }
.weather-storm .weather-layer { background-image: repeating-linear-gradient(105deg, transparent 0 16px, rgba(148,163,184,0.7) 16px 19px); animation: fall 1.1s linear infinite; }
@keyframes fall { from { background-position: 0 0; } to { background-position: 0 40px; } }
.pet { position: absolute; left: 50%; bottom: 24px; transform: translateX(-50%); font-size: 84px; line-height: 1; }
.prop { position: absolute; left: 50%; bottom: 108px; transform: translateX(-50%); font-size: 40px; }
.caption { margin: 0; min-height: 48px; font-size: 18px; font-weight: 700; text-align: center; max-width: 34ch; }
.buttons { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; }
.buttons button { min-height: 64px; min-width: 84px; padding: 0 16px; border: 2px solid #cbd5e1; border-radius: 18px; background: white; font-size: 16px; font-weight: 800; cursor: pointer; }
.buttons button[aria-pressed="true"] { border-color: #6366f1; background: #e0e7ff; }
@media (prefers-reduced-motion: reduce) { .weather-layer { animation: none; } .scene { transition: none; } }`;

  const js = `var K = window.KIDLAB || {};
var animal = ${JSON.stringify(animal)};
var captions = ${captions ? "true" : "false"};
var STATES = {
  sun: { label: "Sunny", icon: "☀️", prop: "🕶️", text: "{A} stretches out in the warm sun." },
  rain: { label: "Rainy", icon: "🌧️", prop: "☂️", text: "It is raining, so {A} holds an umbrella." },
  snow: { label: "Snowy", icon: "❄️", prop: "🧣", text: "It is snowing, so {A} puts on a scarf." },
  storm: { label: "Stormy", icon: "⛈️", prop: "💡", text: "A storm is here, so {A} turns on a lamp." },
  wind: { label: "Windy", icon: "🌬️", prop: "🎩", text: "The wind blows, so {A} holds on to a hat." },
  rainbow: { label: "Rainbow", icon: "🌈", prop: "🌈", text: "A rainbow appears and {A} smiles." }
};
var order = ["sun", "rain", "snow", "storm"];
var fifth = ${JSON.stringify(fifthState)};
if (fifth !== "none" && STATES[fifth]) order.push(fifth);
var scene = document.getElementById("scene");
var petEl = document.getElementById("pet");
var propEl = document.getElementById("prop");
var captionEl = document.getElementById("caption");
var buttonsEl = document.getElementById("buttons");
petEl.textContent = animal;
if (!captions) captionEl.style.display = "none";
function setWeather(name) {
  var state = STATES[name];
  if (!state) return;
  scene.className = scene.className.replace(/weather-\\S+/g, "").trim() + " weather-" + name;
  propEl.textContent = state.prop;
  captionEl.textContent = state.text.replace("{A}", animal);
  var buttons = buttonsEl.querySelectorAll("button");
  for (var i = 0; i < buttons.length; i = i + 1) {
    buttons[i].setAttribute("aria-pressed", String(buttons[i].getAttribute("data-weather") === name));
  }
  if (K.soundOn && K.tone) K.tone(360 + order.indexOf(name) * 60, 120, "sine");
}
for (var i = 0; i < order.length; i = i + 1) {
  (function (name) {
    var state = STATES[name];
    var btn = document.createElement("button");
    btn.type = "button";
    btn.setAttribute("data-weather", name);
    btn.setAttribute("aria-label", state.label);
    btn.textContent = state.icon + " " + state.label;
    btn.addEventListener("click", function () { setWeather(name); });
    buttonsEl.appendChild(btn);
  })(order[i]);
}
setWeather("sun");
console.log("Weather window ready.");`;

  return { html, css, js };
}

const weatherWindow = weatherWindowFiles(WEATHER_WINDOW_DEFAULTS);

const BUG_HUNT_DEFAULTS = { hint: true, highlight: false };

function bugHuntFixerFiles(values: Record<string, string | number | boolean>): ProjectFiles {
  const hint = Boolean(values.hint ?? true);
  const highlight = Boolean(values.highlight ?? false);

  const html = `<main class="lab">
  <h1>Bug Hunt Fixer</h1>
  <div id="tabs" class="tabs" role="tablist" aria-label="Broken apps"></div>
  <section id="app" class="app"></section>
  <p id="hint" class="hint"></p>
  <pre id="peek" class="peek"></pre>
</main>`;

  const css = `* { box-sizing: border-box; }
body { margin: 0; min-height: 100vh; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; background: #0f172a; color: #e2e8f0; }
.lab { min-height: 100vh; display: flex; flex-direction: column; gap: 12px; padding: 18px; max-width: 720px; margin: 0 auto; }
h1 { margin: 0; font-size: 22px; }
.tabs { display: flex; flex-wrap: wrap; gap: 8px; }
.tabs button { min-height: 52px; padding: 0 16px; border: 2px solid #334155; border-radius: 14px; background: #1e293b; color: #e2e8f0; font: inherit; font-weight: 700; cursor: pointer; }
.tabs button[aria-selected="true"] { border-color: #38bdf8; background: #0c4a6e; }
.app { flex: 1; min-height: 180px; border: 2px solid #334155; border-radius: 16px; padding: 18px; background: #111c33; }
.mini p { margin: 0 0 10px; }
.verdict { font-size: 20px; font-weight: 800; color: #7dd3fc; }
.range { width: 100%; }
.mini button { min-height: 52px; padding: 0 18px; border: 0; border-radius: 14px; background: #38bdf8; color: #082f49; font: inherit; font-weight: 800; cursor: pointer; }
.hint { margin: 0; min-height: 22px; color: #fca5a5; font-weight: 700; }
.peek { margin: 0; padding: 12px; border-radius: 10px; background: #020617; color: #fef08a; overflow-x: auto; }
[hidden] { display: none !important; }`;

  const js = `var K = window.KIDLAB || {};
var SHOW_HINT = ${hint ? "true" : "false"};
var HIGHLIGHT = ${highlight ? "true" : "false"};
var app = document.getElementById("app");
var hintEl = document.getElementById("hint");
var peekEl = document.getElementById("peek");
var tabsEl = document.getElementById("tabs");
var active = 0;
function clear(root) { while (root.firstChild) root.removeChild(root.firstChild); }
function el(tag, text, className) {
  var node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}
// App 1: assignment where a comparison belongs — it always looks like a pass.
function renderJudge(root) {
  clear(root);
  var wrap = el("div", "", "mini");
  var out = el("p", "", "verdict");
  var input = document.createElement("input");
  input.type = "range";
  input.min = "0";
  input.max = "100";
  input.value = "50";
  input.className = "range";
  input.setAttribute("aria-label", "Score");
  function check() {
    var score = Number(input.value);
    if (score = 50) {
      out.textContent = "You pass! 🎉";
    } else {
      out.textContent = "Not yet. Try a higher score.";
    }
  }
  input.addEventListener("input", check);
  wrap.appendChild(el("p", "Slide the score, then look at the verdict:"));
  wrap.appendChild(input);
  wrap.appendChild(out);
  root.appendChild(wrap);
  check();
}
// App 2: the first rule catches everyone, so the later branch can never run.
function renderBranch(root) {
  clear(root);
  var wrap = el("div", "", "mini");
  var out = el("p", "", "verdict");
  var input = document.createElement("input");
  input.type = "range";
  input.min = "0";
  input.max = "99";
  input.value = "8";
  input.className = "range";
  input.setAttribute("aria-label", "Age");
  function check() {
    var age = Number(input.value);
    if (age >= 0) {
      out.textContent = "You can ride the BIG coaster! 🎢";
    } else if (age >= 12) {
      out.textContent = "You can ride the small coaster.";
    } else {
      out.textContent = "Too small for now.";
    }
  }
  input.addEventListener("input", check);
  wrap.appendChild(el("p", "Pick an age and read the message:"));
  wrap.appendChild(input);
  wrap.appendChild(out);
  root.appendChild(wrap);
  check();
}
// App 3: the id below does not match the button's id, so the click never wires up.
function renderMissing(root) {
  clear(root);
  var wrap = el("div", "", "mini");
  var counter = 0;
  var out = el("p", "Stars: 0", "verdict");
  var button = document.createElement("button");
  button.id = "next-star";
  button.type = "button";
  button.textContent = "Add a star ⭐";
  var wrong = document.getElementById("nextStar");
  wrong.addEventListener("click", function () {
    counter = counter + 1;
    out.textContent = "Stars: " + counter;
  });
  wrap.appendChild(out);
  wrap.appendChild(button);
  root.appendChild(wrap);
}
var TABS = [
  { label: "Fair Judge", render: renderJudge, hint: "The score is a number. Check the operator: one symbol sets a value instead of comparing it.", line: "if (score = 50) {" },
  { label: "Greedy Branch", render: renderBranch, hint: "The first rule catches every age, so the second rule can never run. Make the first rule check for 12 and up.", line: "if (age >= 0) {" },
  { label: "Missing Element", render: renderMissing, hint: "Read the console error. The button id in the HTML is next-star, but the code looks for nextStar.", line: 'var wrong = document.getElementById("nextStar");' }
];
function select(index) {
  active = index;
  var tab = TABS[index];
  hintEl.hidden = !SHOW_HINT;
  hintEl.textContent = SHOW_HINT ? tab.hint : "";
  peekEl.hidden = !HIGHLIGHT;
  peekEl.textContent = HIGHLIGHT ? tab.line : "";
  var buttons = tabsEl.querySelectorAll("button");
  for (var i = 0; i < buttons.length; i = i + 1) {
    buttons[i].setAttribute("aria-selected", String(i === index));
  }
  try {
    tab.render(app);
  } catch (err) {
    clear(app);
    app.appendChild(el("p", "This app crashed. Read the console error to find the bug.", "verdict"));
    console.error("This app crashed:", err && err.message ? err.message : err);
  }
}
for (var i = 0; i < TABS.length; i = i + 1) {
  (function (index) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.setAttribute("role", "tab");
    btn.textContent = TABS[index].label;
    btn.addEventListener("click", function () { select(index); });
    tabsEl.appendChild(btn);
  })(i);
}
select(0);
console.log("Bug hunt ready. Fix the code, then watch the preview reload.");`;

  return { html, css, js };
}

const bugHuntFixer = bugHuntFixerFiles(BUG_HUNT_DEFAULTS);

const QUIZ_SHOW_DEFAULTS = { set: "true-false", timer: false, sound: true };

function quizShowFiles(values: Record<string, string | number | boolean>): ProjectFiles {
  const set = String(values.set ?? "true-false");
  const timer = Boolean(values.timer ?? false);
  const sound = Boolean(values.sound ?? true);

  const html = `<main class="quiz">
  <header class="bar">
    <span>Score: <strong id="score">0</strong></span>
    <span id="timer" class="timer"></span>
  </header>
  <div id="card" class="card"></div>
</main>`;

  const css = `* { box-sizing: border-box; }
body { margin: 0; min-height: 100vh; font-family: system-ui, sans-serif; background: linear-gradient(#ede9fe, #e0f2fe); color: #1e1b4b; }
.quiz { min-height: 100vh; display: flex; flex-direction: column; gap: 14px; align-items: center; justify-content: center; padding: 20px; }
.bar { display: flex; gap: 18px; width: min(560px, 100%); justify-content: space-between; font-size: 17px; font-weight: 800; }
.timer { color: #b91c1c; }
.card { width: min(560px, 100%); background: white; border-radius: 24px; padding: 24px; box-shadow: 0 18px 40px -24px #4338ca; }
.ask { margin: 0 0 16px; font-size: clamp(20px, 4vw, 26px); font-weight: 800; }
.options { display: flex; flex-direction: column; gap: 10px; }
.options button { min-height: 60px; border: 2px solid #c7d2fe; border-radius: 16px; background: #f5f3ff; font: inherit; font-size: 18px; font-weight: 700; text-align: left; padding: 0 18px; cursor: pointer; }
.options button.correct { border-color: #16a34a; background: #dcfce7; }
.options button.wrong { border-color: #dc2626; background: #fee2e2; }
.feedback { margin: 16px 0 0; min-height: 26px; font-weight: 700; color: #4338ca; }
.next { margin-top: 12px; min-height: 52px; padding: 0 22px; border: 0; border-radius: 16px; background: #4f46e5; color: white; font: inherit; font-weight: 800; cursor: pointer; }
@media (prefers-reduced-motion: reduce) { .card, .options button { animation: none; transition: none; } }`;

  const js = `var K = window.KIDLAB || {};
var SETS = {
  "true-false": [
    { ask: "The sun is a star.", options: ["True", "False"], correct: 0, why: "The sun is the closest star to Earth." },
    { ask: "A whale is a fish.", options: ["True", "False"], correct: 1, why: "A whale breathes air, so it is a mammal, not a fish." },
    { ask: "Ice is frozen water.", options: ["True", "False"], correct: 0, why: "Water turns to ice when it gets cold enough." }
  ],
  animals: [
    { ask: "Which animal has black and white stripes?", options: ["Zebra", "Elephant", "Penguin"], correct: 0, why: "A zebra is famous for its black and white stripes." },
    { ask: "Which animal can fly?", options: ["Bat", "Cat", "Cow"], correct: 0, why: "A bat has wings and can fly; cats and cows cannot." },
    { ask: "Which animal lives in the sea?", options: ["Camel", "Octopus", "Horse"], correct: 1, why: "An octopus lives in the ocean." }
  ],
  maths: [
    { ask: "What is 3 + 4?", options: ["6", "7", "8"], correct: 1, why: "3 + 4 = 7." },
    { ask: "What is 10 - 2?", options: ["8", "9", "12"], correct: 0, why: "10 - 2 = 8." },
    { ask: "What is 2 + 2 + 2?", options: ["4", "6", "8"], correct: 1, why: "2 + 2 + 2 = 6." }
  ],
  "about-me": [
    { ask: "How many eyes do you have?", options: ["1", "2", "3"], correct: 1, why: "Most people have two eyes." },
    { ask: "How many fingers are on one hand?", options: ["4", "5", "6"], correct: 1, why: "One hand has five fingers." },
    { ask: "How many legs does a person have?", options: ["2", "3", "4"], correct: 0, why: "A person has two legs." }
  ]
};
var questions = SETS[${JSON.stringify(set)}] || SETS["true-false"];
var timerOn = ${timer ? "true" : "false"};
var sound = ${sound ? "true" : "false"};
var current = 0;
var score = 0;
var locked = false;
var timeLeft = 20;
var timerId = null;
var card = document.getElementById("card");
var scoreEl = document.getElementById("score");
var timerEl = document.getElementById("timer");
function clear(root) { while (root.firstChild) root.removeChild(root.firstChild); }
function el(tag, text, className) {
  var node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function stopTimer() { if (timerId) { clearInterval(timerId); timerId = null; } }
function startTimer() {
  stopTimer();
  if (!timerOn) { timerEl.textContent = ""; return; }
  timeLeft = 20;
  timerEl.textContent = "⏱ " + timeLeft;
  timerId = setInterval(function () {
    timeLeft = timeLeft - 1;
    timerEl.textContent = "⏱ " + timeLeft;
    if (timeLeft <= 0) { stopTimer(); timeUp(); }
  }, 1000);
}
function next() {
  current = (current + 1) % questions.length;
  render();
}
function timeUp() {
  if (locked) return;
  locked = true;
  var q = questions[current];
  var buttons = card.querySelectorAll(".options button");
  if (buttons[q.correct]) buttons[q.correct].classList.add("correct");
  var feedback = card.querySelector(".feedback");
  if (feedback) feedback.textContent = "Time's up! " + q.why;
  showNext();
}
function showNext() {
  var row = card.querySelector(".options");
  if (!row || card.querySelector(".next")) return;
  var btn = el("button", "Next question", "next");
  btn.type = "button";
  btn.addEventListener("click", next);
  card.appendChild(btn);
}
function answer(index, btn) {
  if (locked) return;
  var q = questions[current];
  if (index === q.correct) {
    locked = true;
    stopTimer();
    btn.classList.add("correct");
    score = score + 1;
    scoreEl.textContent = String(score);
    var feedback = card.querySelector(".feedback");
    if (feedback) feedback.textContent = "Yes! " + q.why;
    if (sound && K.soundOn && K.tone) K.tone(660, 140, "sine");
    setTimeout(next, 900);
  } else {
    btn.classList.add("wrong");
    var note = card.querySelector(".feedback");
    if (note) note.textContent = q.why;
    if (sound && K.soundOn && K.tone) K.tone(180, 160, "sawtooth");
  }
}
function render() {
  stopTimer();
  locked = false;
  clear(card);
  var q = questions[current];
  card.appendChild(el("p", q.ask, "ask"));
  var options = el("div", "", "options");
  for (var i = 0; i < q.options.length; i = i + 1) {
    (function (index) {
      var btn = el("button", q.options[index], "");
      btn.type = "button";
      btn.addEventListener("click", function () { answer(index, btn); });
      options.appendChild(btn);
    })(i);
  }
  card.appendChild(options);
  card.appendChild(el("p", "", "feedback"));
  startTimer();
}
render();
console.log("Quiz ready with " + questions.length + " questions.");`;

  return { html, css, js };
}

const quizShow = quizShowFiles(QUIZ_SHOW_DEFAULTS);

const PROMPT_LAB_DEFAULTS = {
  set: "starter",
  useColour: true,
  useShape: true,
  useSize: true,
  useSound: true,
  threshold: 0.7,
  showConfidence: true,
};

function promptLabFiles(values: Record<string, string | number | boolean>): ProjectFiles {
  const set = String(values.set ?? "starter");
  const features = {
    colour: Boolean(values.useColour ?? true),
    shape: Boolean(values.useShape ?? true),
    size: Boolean(values.useSize ?? true),
    sound: Boolean(values.useSound ?? true),
  };
  const threshold = Math.min(0.9, Math.max(0.4, Number(values.threshold ?? 0.7)));
  const showConfidence = Boolean(values.showConfidence ?? true);

  const html = `<main class="lab">
  <h1>Prompt Lab</h1>
  <div class="cols">
    <section class="panel">
      <h2>Training examples <span id="count" class="count"></span></h2>
      <div id="training" class="list"></div>
    </section>
    <section class="panel">
      <h2>Test the model</h2>
      <div id="tray" class="tray"></div>
      <div id="result" class="result"></div>
    </section>
  </div>
  <p class="note">A model only knows its training examples. Add one and watch the confidence move.</p>
</main>`;

  const css = `* { box-sizing: border-box; }
body { margin: 0; min-height: 100vh; font-family: system-ui, sans-serif; background: #f0fdfa; color: #134e4a; }
.lab { min-height: 100vh; display: flex; flex-direction: column; gap: 14px; padding: 18px; max-width: 820px; margin: 0 auto; }
h1 { margin: 0; font-size: clamp(20px, 4vw, 28px); }
.cols { display: grid; gap: 14px; grid-template-columns: 1fr 1fr; }
@media (max-width: 620px) { .cols { grid-template-columns: 1fr; } }
.panel { background: white; border-radius: 18px; padding: 16px; border: 2px solid #ccfbf1; }
h2 { margin: 0 0 10px; font-size: 16px; }
.count { color: #0f766e; font-weight: 700; }
.list { display: flex; flex-direction: column; gap: 8px; }
.card { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 12px; background: #f0fdfa; }
.card .emoji { font-size: 26px; }
.card .meta { font-size: 13px; color: #0f766e; }
.tag { margin-left: auto; font-size: 12px; font-weight: 800; padding: 2px 8px; border-radius: 999px; background: #ccfbf1; }
.tray { display: flex; flex-wrap: wrap; gap: 8px; }
.tray button { min-width: 60px; min-height: 60px; border: 2px solid #99f6e4; border-radius: 14px; background: #f0fdfa; font-size: 30px; cursor: pointer; }
.result { margin-top: 14px; min-height: 90px; }
.result .verdict { font-size: 20px; font-weight: 800; margin: 0 0 6px; }
.result .sure { color: #0f766e; }
.result .unsure { color: #b45309; }
.bar { height: 14px; border-radius: 999px; background: #e2e8f0; overflow: hidden; }
.bar span { display: block; height: 100%; background: #14b8a6; }
.small { margin: 6px 0 0; font-size: 13px; color: #0f766e; }
.add { margin-top: 10px; min-height: 44px; padding: 0 16px; border: 0; border-radius: 12px; background: #0d9488; color: white; font: inherit; font-weight: 800; cursor: pointer; }
.note { margin: 0; font-size: 14px; color: #0f766e; }`;

  const js = `var K = window.KIDLAB || {};
var DATA = {
  starter: [
    { emoji: "🍎", name: "apple", colour: "red", shape: "round", size: "small", sound: "none", label: "fruit" },
    { emoji: "⚽", name: "ball", colour: "white", shape: "round", size: "small", sound: "none", label: "toy" },
    { emoji: "🚗", name: "car", colour: "red", shape: "boxy", size: "big", sound: "vroom", label: "toy" },
    { emoji: "🍌", name: "banana", colour: "yellow", shape: "long", size: "small", sound: "none", label: "fruit" },
    { emoji: "🐘", name: "purple elephant", colour: "purple", shape: "animal", size: "big", sound: "trumpet", label: "animal" },
    { emoji: "🧱", name: "red block", colour: "red", shape: "boxy", size: "small", sound: "none", label: "toy" }
  ],
  fruit: [
    { emoji: "🍎", name: "apple", colour: "red", shape: "round", size: "small", sound: "none", label: "fruit" },
    { emoji: "🍌", name: "banana", colour: "yellow", shape: "long", size: "small", sound: "none", label: "fruit" },
    { emoji: "🍇", name: "grapes", colour: "purple", shape: "round", size: "small", sound: "none", label: "fruit" },
    { emoji: "🥕", name: "carrot", colour: "orange", shape: "long", size: "small", sound: "none", label: "veg" },
    { emoji: "🍪", name: "cookie", colour: "brown", shape: "round", size: "small", sound: "none", label: "treat" }
  ],
  animals: [
    { emoji: "🐶", name: "dog", colour: "brown", shape: "animal", size: "big", sound: "bark", label: "animal" },
    { emoji: "🐱", name: "cat", colour: "grey", shape: "animal", size: "small", sound: "meow", label: "animal" },
    { emoji: "🐟", name: "fish", colour: "blue", shape: "animal", size: "small", sound: "blub", label: "animal" },
    { emoji: "🐘", name: "elephant", colour: "grey", shape: "animal", size: "big", sound: "trumpet", label: "animal" },
    { emoji: "🦋", name: "butterfly", colour: "purple", shape: "insect", size: "small", sound: "none", label: "insect" }
  ]
};
var FEATURES = [];
if (${features.colour ? "true" : "false"}) FEATURES.push("colour");
if (${features.shape ? "true" : "false"}) FEATURES.push("shape");
if (${features.size ? "true" : "false"}) FEATURES.push("size");
if (${features.sound ? "true" : "false"}) FEATURES.push("sound");
var THRESHOLD = ${threshold};
var SHOW_CONFIDENCE = ${showConfidence ? "true" : "false"};
var items = DATA[${JSON.stringify(set)}] || DATA.starter;
var trainCount = Math.min(3, items.length);
var training = items.slice(0, trainCount).slice();
var testItems = items.slice(trainCount).slice();
var lastAdded = null;
var trainingEl = document.getElementById("training");
var trayEl = document.getElementById("tray");
var resultEl = document.getElementById("result");
var countEl = document.getElementById("count");
function clear(root) { while (root.firstChild) root.removeChild(root.firstChild); }
function el(tag, text, className) {
  var node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function classify(item) {
  if (FEATURES.length === 0) return { label: "not sure", matches: 0, confidence: 0, total: training.length };
  var need = Math.ceil(FEATURES.length / 2);
  var matches = [];
  for (var i = 0; i < training.length; i = i + 1) {
    var score = 0;
    for (var f = 0; f < FEATURES.length; f = f + 1) {
      if (training[i][FEATURES[f]] === item[FEATURES[f]]) score = score + 1;
    }
    if (score >= need) matches.push(training[i]);
  }
  var confidence = training.length ? matches.length / training.length : 0;
  var label = "not sure";
  if (matches.length > 0) {
    var counts = {};
    for (var j = 0; j < matches.length; j = j + 1) {
      counts[matches[j].label] = (counts[matches[j].label] || 0) + 1;
    }
    var best = null;
    var bestCount = -1;
    for (var key in counts) {
      if (counts[key] > bestCount) { bestCount = counts[key]; best = key; }
    }
    label = best;
  }
  return { label: label, matches: matches.length, confidence: confidence, total: training.length };
}
function renderTraining() {
  clear(trainingEl);
  countEl.textContent = "(" + training.length + ")";
  for (var i = 0; i < training.length; i = i + 1) {
    var example = training[i];
    var card = el("div", "", "card");
    card.appendChild(el("span", example.emoji, "emoji"));
    var info = el("div", "", "meta");
    info.appendChild(el("div", example.name, ""));
    info.appendChild(el("div", "colour " + example.colour + " · shape " + example.shape + " · " + example.size, ""));
    card.appendChild(info);
    card.appendChild(el("span", example.label, "tag"));
    trainingEl.appendChild(card);
  }
}
function renderTray() {
  clear(trayEl);
  if (testItems.length === 0) {
    trayEl.appendChild(el("p", "All examples are in training now.", "small"));
    return;
  }
  for (var i = 0; i < testItems.length; i = i + 1) {
    (function (item) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = item.emoji;
      btn.setAttribute("aria-label", item.name);
      btn.addEventListener("click", function () { predict(item); });
      trayEl.appendChild(btn);
    })(testItems[i]);
  }
}
function predict(item) {
  var result = classify(item);
  var unsure = result.matches === 0 || result.confidence < THRESHOLD;
  clear(resultEl);
  var verdict = el("p", "", "verdict " + (unsure ? "unsure" : "sure"));
  verdict.textContent = unsure ? "I'm not sure 🤔" : "Model says: " + result.label;
  resultEl.appendChild(verdict);
  if (SHOW_CONFIDENCE) {
    var bar = el("div", "", "bar");
    var fill = el("span", "", "");
    fill.style.width = Math.round(result.confidence * 100) + "%";
    bar.appendChild(fill);
    resultEl.appendChild(bar);
  }
  var pct = Math.round(result.confidence * 100);
  resultEl.appendChild(el("p", "Matched " + result.matches + " of " + result.total + " training examples (" + pct + "%).", "small"));
  if (K.soundOn && K.tone) K.tone(unsure ? 220 : 620, 120, "sine");
  var exists = training.indexOf(item) !== -1;
  if (!exists) {
    var add = el("button", "Add to training", "add");
    add.type = "button";
    add.addEventListener("click", function () {
      training.push(item);
      testItems = testItems.filter(function (t) { return t !== item; });
      renderTraining();
      renderTray();
      predict(item);
    });
    resultEl.appendChild(add);
  }
}
renderTraining();
renderTray();
resultEl.appendChild(el("p", "Tap an item to test the model.", "small"));
console.log("Prompt Lab ready. Add an example and re-test.");`;

  return { html, css, js };
}

const promptLab = promptLabFiles(PROMPT_LAB_DEFAULTS);

// --- Bundle B: Sandbox Variety --------------------------------------------

const FIREWORKS_DEFAULTS = {
  burst: "ring",
  gravity: 3,
  sparks: 60,
  trails: true,
  autoLaunch: false,
};

function fireworksLabFiles(values: Record<string, string | number | boolean>): ProjectFiles {
  const burst = String(values.burst ?? "ring");
  const gravity = Math.min(10, Math.max(0, Number(values.gravity ?? 3)));
  const sparks = Math.min(120, Math.max(30, Number(values.sparks ?? 60)));
  const trails = Boolean(values.trails ?? true);
  const autoLaunch = Boolean(values.autoLaunch ?? false);

  const html = `<canvas id="sky"></canvas>
<p class="hint">Tap the sky!</p>`;

  const css = `* { box-sizing: border-box; }
html, body { margin: 0; height: 100%; background: #030712; overflow: hidden; }
canvas { display: block; width: 100%; height: 100vh; touch-action: manipulation; }
.hint { position: fixed; inset: auto 0 18px 0; margin: 0; text-align: center; color: #e2e8f0; font: 700 16px system-ui, sans-serif; opacity: 0.7; pointer-events: none; }`;

  const js = `var K = window.KIDLAB || {};
var canvas = document.getElementById("sky");
var ctx = canvas.getContext("2d");
var style = ${JSON.stringify(burst)};
var gravity = ${(gravity / 10).toFixed(2)};
var sparkCount = ${sparks};
var trails = ${trails ? "true" : "false"};
var autoLaunch = ${autoLaunch ? "true" : "false"};
var reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
// Hard cap so 20 quick taps stay smooth: never grow past 1,500 particles.
var MAX = 1500;
var particles = [];
function size() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
size();
window.addEventListener("resize", size);
ctx.fillStyle = "#030712";
ctx.fillRect(0, 0, canvas.width, canvas.height);
function burst(x, y) {
  if (reduce) { drawStaticBurst(x, y); return; }
  var baseHue = Math.floor(Math.random() * 360);
  var room = MAX - particles.length;
  var n = Math.min(sparkCount, Math.max(0, room));
  for (var i = 0; i < n; i = i + 1) {
    var angle = (Math.PI * 2 * i) / n;
    var speed = style === "crackle" ? 1 + Math.random() * 5 : 2 + Math.random() * 2.4;
    var vy = Math.sin(angle) * speed;
    if (style === "willow") vy = Math.abs(vy) * 0.5 + 0.6;
    particles.push({
      x: x,
      y: y,
      vx: Math.cos(angle) * speed,
      vy: vy,
      life: 1,
      hue: baseHue + Math.random() * 40
    });
  }
  if (K.soundOn && K.tone) K.tone(120 + Math.random() * 80, 140, "triangle");
}
function drawStaticBurst(x, y) {
  var hue = Math.floor(Math.random() * 360);
  for (var i = 0; i < sparkCount; i = i + 1) {
    var angle = (Math.PI * 2 * i) / sparkCount;
    var r = 40 + (i % 5) * 26;
    ctx.fillStyle = "hsl(" + (hue + i * 3) + " 90% 65%)";
    ctx.fillRect(x + Math.cos(angle) * r, y + Math.sin(angle) * r, 3, 3);
  }
}
function frame() {
  if (trails) {
    ctx.fillStyle = "rgba(3,7,18,0.22)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  } else {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  for (var i = particles.length - 1; i >= 0; i = i - 1) {
    var p = particles[i];
    p.vy = p.vy + gravity;
    p.x = p.x + p.vx;
    p.y = p.y + p.vy;
    p.vx = p.vx * 0.99;
    p.vy = p.vy * 0.99;
    p.life = p.life - 0.012;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = "hsl(" + p.hue + " 90% 65%)";
    ctx.fillRect(p.x, p.y, 3, 3);
  }
  ctx.globalAlpha = 1;
  requestAnimationFrame(frame);
}
canvas.addEventListener("pointerdown", function (e) {
  var rect = canvas.getBoundingClientRect();
  burst(e.clientX - rect.left, e.clientY - rect.top);
});
if (autoLaunch && !reduce) {
  setInterval(function () {
    burst(canvas.width * (0.2 + Math.random() * 0.6), canvas.height * (0.2 + Math.random() * 0.4));
  }, 1200);
}
if (!reduce) frame();
console.log("Fireworks ready.");`;

  return { html, css, js };
}

const fireworksLab = fireworksLabFiles(FIREWORKS_DEFAULTS);

const BEAT_MACHINE_DEFAULTS = { kit: "drums", grid: "4x8", tempo: 100, swing: false };

function beatMachineFiles(values: Record<string, string | number | boolean>): ProjectFiles {
  const kit = String(values.kit ?? "drums");
  const grid = String(values.grid ?? "4x8");
  const tempo = Math.min(160, Math.max(60, Number(values.tempo ?? 100)));
  const swing = Boolean(values.swing ?? false);
  const [rows, cols] = grid.split("x").map((part) => Math.max(1, Number(part)));

  const html = `<main class="beat">
  <header class="bar">
    <h1>Beat Machine</h1>
    <button id="play" class="play" type="button" aria-pressed="false">▶ Play</button>
    <span id="tempo" class="tempo"></span>
  </header>
  <div id="grid" class="grid" role="group" aria-label="Beat grid"></div>
  <p class="hint">Tap squares to build a beat, then press play.</p>
</main>`;

  const css = `* { box-sizing: border-box; }
body { margin: 0; min-height: 100vh; font-family: system-ui, sans-serif; background: #1e1b4b; color: #e0e7ff; }
.beat { min-height: 100vh; display: flex; flex-direction: column; gap: 14px; padding: 18px; align-items: center; justify-content: center; }
.bar { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
h1 { margin: 0; font-size: 22px; }
.play { min-height: 52px; padding: 0 20px; border: 0; border-radius: 14px; background: #a78bfa; color: #1e1b4b; font: inherit; font-weight: 800; cursor: pointer; }
.tempo { font-weight: 700; color: #c7d2fe; }
.grid { display: grid; gap: 6px; width: min(680px, 100%); }
.cell { aspect-ratio: 1 / 1; border: 0; border-radius: 8px; background: #312e81; cursor: pointer; }
.cell.on { background: #a78bfa; }
.cell.playing { box-shadow: inset 0 0 0 3px #fbbf24; }
.hint { margin: 0; font-size: 14px; color: #c7d2fe; }
@media (prefers-reduced-motion: reduce) { .cell { transition: none; } }`;

  const js = `var K = window.KIDLAB || {};
var KITS = {
  drums: [
    { f: 90, t: "sine" }, { f: 180, t: "square" }, { f: 1200, t: "square" },
    { f: 240, t: "triangle" }, { f: 600, t: "sawtooth" }
  ],
  bells: [
    { f: 523, t: "sine" }, { f: 659, t: "sine" }, { f: 784, t: "sine" },
    { f: 1047, t: "sine" }, { f: 1319, t: "sine" }
  ],
  bloops: [
    { f: 196, t: "triangle" }, { f: 247, t: "triangle" }, { f: 294, t: "triangle" },
    { f: 392, t: "triangle" }, { f: 494, t: "triangle" }
  ]
};
var ROWS = ${rows};
var COLS = ${cols};
var kit = KITS[${JSON.stringify(kit)}] || KITS.drums;
var tempo = ${tempo};
var swing = ${swing ? "true" : "false"};
var grid = [];
var cells = [];
var playing = false;
var timer = null;
var nextTime = 0;
var currentCol = 0;
var playhead = -1;
var gridEl = document.getElementById("grid");
var playBtn = document.getElementById("play");
var tempoEl = document.getElementById("tempo");
gridEl.style.gridTemplateColumns = "repeat(" + COLS + ", 1fr)";
tempoEl.textContent = tempo + " BPM";
for (var r = 0; r < ROWS; r = r + 1) {
  grid[r] = [];
  cells[r] = [];
  for (var c = 0; c < COLS; c = c + 1) {
    grid[r][c] = false;
    (function (row, col) {
      var cell = document.createElement("button");
      cell.type = "button";
      cell.className = "cell";
      cell.setAttribute("aria-label", "Row " + (row + 1) + " column " + (col + 1));
      cell.setAttribute("aria-pressed", "false");
      cell.addEventListener("click", function () {
        grid[row][col] = !grid[row][col];
        cell.classList.toggle("on", grid[row][col]);
        cell.setAttribute("aria-pressed", String(grid[row][col]));
      });
      gridEl.appendChild(cell);
      cells[row][col] = cell;
    })(r, c);
  }
}
function markPlayhead(col) {
  for (var r = 0; r < ROWS; r = r + 1) {
    for (var c = 0; c < COLS; c = c + 1) {
      cells[r][c].classList.toggle("playing", c === col && playhead >= 0);
    }
  }
}
function fireColumn(col) {
  playhead = col;
  markPlayhead(col);
  for (var r = 0; r < ROWS; r = r + 1) {
    if (grid[r][col]) {
      var voice = kit[r % kit.length];
      if (K.soundOn && K.unlockAudio) K.unlockAudio();
      if (K.tone) K.tone(voice.f, 90, voice.t);
    }
  }
}
function stepDuration(col) {
  var base = 60 / tempo / 2;
  if (!swing) return base;
  return base * (col % 2 === 0 ? 1.25 : 0.75);
}
function tick() {
  var now = performance.now() / 1000;
  var guard = 0;
  while (nextTime < now + 0.08 && guard < 4) {
    fireColumn(currentCol);
    nextTime = nextTime + stepDuration(currentCol);
    currentCol = (currentCol + 1) % COLS;
    guard = guard + 1;
  }
}
function stop() {
  playing = false;
  if (timer) clearInterval(timer);
  timer = null;
  playhead = -1;
  markPlayhead(-1);
  playBtn.textContent = "▶ Play";
  playBtn.setAttribute("aria-pressed", "false");
}
function start() {
  playing = true;
  currentCol = 0;
  nextTime = performance.now() / 1000;
  timer = setInterval(tick, 25);
  playBtn.textContent = "■ Stop";
  playBtn.setAttribute("aria-pressed", "true");
}
playBtn.addEventListener("click", function () {
  if (playing) stop();
  else start();
});
console.log("Beat machine ready: " + ROWS + "x" + COLS + " at " + tempo + " BPM.");`;

  return { html, css, js };
}

const beatMachine = beatMachineFiles(BEAT_MACHINE_DEFAULTS);

const PIXEL_ART_DEFAULTS = {
  grid: "16",
  palette: "bright",
  mirror: false,
  animatePreview: true,
};

function pixelArtFiles(values: Record<string, string | number | boolean>): ProjectFiles {
  const gridSize = Math.min(32, Math.max(8, Number(values.grid ?? 16)));
  const palette = String(values.palette ?? "bright");
  const mirror = Boolean(values.mirror ?? false);
  const animatePreview = Boolean(values.animatePreview ?? true);

  const html = `<main class="studio">
  <div class="top">
    <div id="palette" class="palette" role="group" aria-label="Colours"></div>
    <div class="tools">
      <button id="fill" class="tool" type="button" aria-pressed="false">🪣 Fill</button>
      <button id="eraser" class="tool" type="button" aria-pressed="false">🧽 Erase</button>
      <button id="save" class="tool" type="button">⬇️ Save PNG</button>
    </div>
  </div>
  <div class="main">
    <canvas id="board" class="board"></canvas>
    <div class="side">
      <canvas id="preview" class="preview"></canvas>
      <p class="side-label">Preview</p>
    </div>
  </div>
</main>`;

  const css = `* { box-sizing: border-box; }
body { margin: 0; min-height: 100vh; font-family: system-ui, sans-serif; background: #f8fafc; color: #1e293b; }
.studio { min-height: 100vh; display: flex; flex-direction: column; gap: 14px; padding: 16px; align-items: center; }
.top { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: center; width: min(720px, 100%); }
.palette { display: flex; flex-wrap: wrap; gap: 6px; }
.swatch { width: 40px; height: 40px; border: 3px solid transparent; border-radius: 10px; cursor: pointer; }
.swatch.chosen { border-color: #111827; }
.tools { display: flex; gap: 6px; }
.tool { min-height: 44px; padding: 0 12px; border: 2px solid #cbd5e1; border-radius: 12px; background: white; font: inherit; font-weight: 800; cursor: pointer; }
.tool.on { border-color: #6366f1; background: #e0e7ff; }
.main { display: flex; gap: 16px; flex-wrap: wrap; justify-content: center; align-items: flex-start; }
.board { width: min(520px, 88vw); height: auto; aspect-ratio: 1 / 1; border-radius: 12px; box-shadow: 0 12px 30px -16px #334155; touch-action: none; image-rendering: pixelated; cursor: crosshair; background: white; }
.side { display: flex; flex-direction: column; align-items: center; gap: 6px; }
.preview { width: 128px; height: 128px; border-radius: 12px; background: repeating-conic-gradient(#e2e8f0 0% 25%, #f8fafc 0% 50%) 50% / 20px 20px; image-rendering: pixelated; }
.side-label { margin: 0; font-size: 13px; font-weight: 700; color: #64748b; }`;

  const js = `var K = window.KIDLAB || {};
var PALETTES = {
  bright: ["#ef4444", "#f97316", "#facc15", "#22c55e", "#06b6d4", "#6366f1", "#ec4899", "#111827"],
  pastel: ["#fca5a5", "#fdba74", "#fde68a", "#86efac", "#a5f3fc", "#c7d2fe", "#f9a8d4", "#e5e7eb"],
  gameboy: ["#0f380f", "#306230", "#8bac0f", "#9bbc0f"]
};
var N = ${gridSize};
var MIRROR = ${mirror ? "true" : "false"};
var ANIMATE = ${animatePreview ? "true" : "false"};
var COLOURS = PALETTES[${JSON.stringify(palette)}] || PALETTES.bright;
var CELL = 20;
var pixels = [];
for (var y = 0; y < N; y = y + 1) {
  pixels[y] = [];
  for (var x = 0; x < N; x = x + 1) pixels[y][x] = "";
}
var board = document.getElementById("board");
var ctx = board.getContext("2d");
var preview = document.getElementById("preview");
var pctx = preview.getContext("2d");
board.width = N * CELL;
board.height = N * CELL;
preview.width = N * 8;
preview.height = N * 8;
var selected = COLOURS[0];
var tool = "paint";
var drawing = false;
var paletteEl = document.getElementById("palette");
var fillBtn = document.getElementById("fill");
var eraserBtn = document.getElementById("eraser");
var saveBtn = document.getElementById("save");
function drawBoard() {
  ctx.clearRect(0, 0, board.width, board.height);
  for (var y = 0; y < N; y = y + 1) {
    for (var x = 0; x < N; x = x + 1) {
      ctx.fillStyle = pixels[y][x] || (((x + y) % 2 === 0) ? "#ffffff" : "#eef2f7");
      ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 1;
      ctx.strokeRect(x * CELL + 0.5, y * CELL + 0.5, CELL - 1, CELL - 1);
    }
  }
}
function drawPreview() {
  pctx.clearRect(0, 0, preview.width, preview.height);
  var scale = preview.width / N;
  var offset = ANIMATE ? Math.sin(performance.now() / 300) * scale * 0.6 : 0;
  pctx.save();
  pctx.translate(offset, 0);
  for (var y = 0; y < N; y = y + 1) {
    for (var x = 0; x < N; x = x + 1) {
      if (!pixels[y][x]) continue;
      pctx.fillStyle = pixels[y][x];
      pctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
  pctx.restore();
}
function update() { drawBoard(); drawPreview(); }
function setCell(x, y, colour) {
  if (x < 0 || y < 0 || x >= N || y >= N) return;
  pixels[y][x] = colour;
}
function paint(x, y) {
  var colour = tool === "erase" ? "" : selected;
  setCell(x, y, colour);
  if (MIRROR) setCell(N - 1 - x, y, colour);
  update();
}
function floodFill(sx, sy) {
  var target = pixels[sy][sx];
  if (target === selected) return;
  var stack = [[sx, sy]];
  while (stack.length > 0) {
    var point = stack.pop();
    var x = point[0];
    var y = point[1];
    if (x < 0 || y < 0 || x >= N || y >= N) continue;
    if (pixels[y][x] !== target) continue;
    pixels[y][x] = selected;
    stack.push([x + 1, y]);
    stack.push([x - 1, y]);
    stack.push([x, y + 1]);
    stack.push([x, y - 1]);
  }
  update();
}
function cellFromEvent(event) {
  var rect = board.getBoundingClientRect();
  var x = Math.floor(((event.clientX - rect.left) / rect.width) * N);
  var y = Math.floor(((event.clientY - rect.top) / rect.height) * N);
  return { x: Math.max(0, Math.min(N - 1, x)), y: Math.max(0, Math.min(N - 1, y)) };
}
board.addEventListener("pointerdown", function (event) {
  board.setPointerCapture(event.pointerId);
  var cell = cellFromEvent(event);
  if (tool === "fill") { floodFill(cell.x, cell.y); return; }
  drawing = true;
  paint(cell.x, cell.y);
});
board.addEventListener("pointermove", function (event) {
  if (!drawing) return;
  var cell = cellFromEvent(event);
  paint(cell.x, cell.y);
});
function stopDrawing() { drawing = false; }
board.addEventListener("pointerup", stopDrawing);
board.addEventListener("pointercancel", stopDrawing);
board.addEventListener("pointerleave", stopDrawing);
function setTool(next) {
  tool = next;
  fillBtn.setAttribute("aria-pressed", String(tool === "fill"));
  fillBtn.classList.toggle("on", tool === "fill");
  eraserBtn.setAttribute("aria-pressed", String(tool === "erase"));
  eraserBtn.classList.toggle("on", tool === "erase");
}
fillBtn.addEventListener("click", function () { setTool(tool === "fill" ? "paint" : "fill"); });
eraserBtn.addEventListener("click", function () { setTool(tool === "erase" ? "paint" : "erase"); });
for (var i = 0; i < COLOURS.length; i = i + 1) {
  (function (colour) {
    var swatch = document.createElement("button");
    swatch.type = "button";
    swatch.className = "swatch";
    swatch.style.background = colour;
    swatch.setAttribute("aria-label", "Colour " + colour);
    swatch.addEventListener("click", function () {
      selected = colour;
      setTool("paint");
      var all = paletteEl.querySelectorAll(".swatch");
      for (var j = 0; j < all.length; j = j + 1) all[j].classList.toggle("chosen", all[j] === swatch);
    });
    paletteEl.appendChild(swatch);
    if (i === 0) swatch.classList.add("chosen");
  })(COLOURS[i]);
}
saveBtn.addEventListener("click", function () {
  var sprite = document.createElement("canvas");
  sprite.width = N;
  sprite.height = N;
  var sctx = sprite.getContext("2d");
  for (var y = 0; y < N; y = y + 1) {
    for (var x = 0; x < N; x = x + 1) {
      if (pixels[y][x]) { sctx.fillStyle = pixels[y][x]; sctx.fillRect(x, y, 1, 1); }
    }
  }
  if (K.exportPng) K.exportPng(sprite, "my-sprite");
});
function loop() {
  drawPreview();
  if (ANIMATE) requestAnimationFrame(loop);
}
update();
loop();
console.log("Pixel art ready: " + N + "x" + N + ".");`;

  return { html, css, js };
}

const pixelArt = pixelArtFiles(PIXEL_ART_DEFAULTS);

const PLATFORMER_DEFAULTS = { level: "1", character: "🐸", gravity: 5, coins: true };

function platformerKitFiles(values: Record<string, string | number | boolean>): ProjectFiles {
  const level = String(values.level ?? "1");
  const character = String(values.character ?? "🐸");
  const gravity = Math.min(10, Math.max(1, Number(values.gravity ?? 5)));

  const html = `<main class="game">
  <header class="hud">
    <span id="level" class="level"></span>
  </header>
  <canvas id="stage" tabindex="0"></canvas>
  <p class="hint">Arrow keys or A/D to move · Space or ↑ to jump</p>
</main>`;

  const css = `* { box-sizing: border-box; }
body { margin: 0; min-height: 100vh; font-family: system-ui, sans-serif; background: #0f172a; color: #e2e8f0; }
.game { min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; padding: 16px; }
.hud { display: flex; gap: 22px; font-weight: 800; font-size: 17px; }
.level { color: #7dd3fc; }
canvas { max-width: 100%; height: auto; border-radius: 12px; background: #1e293b; image-rendering: pixelated; outline: none; }
.hint { margin: 0; font-size: 13px; color: #94a3b8; }`;

  const js = `// The level is a list of strings — change ONE character to change the level.
// # wall   . empty   S start   F flag   ^ pit (respawn)
var LEVELS = [
  [
    "####################",
    "#S.................#",
    "#..................#",
    "#..................#",
    "#.........###......#",
    "#..................#",
    "#..............F...#",
    "####################"
  ],
  [
    "####################",
    "#S.................#",
    "#..................#",
    "#..................#",
    "#..........###.....#",
    "#..................#",
    "#....^^.......F....#",
    "####################"
  ],
  [
    "####################",
    "#S.................#",
    "#....###.....###...#",
    "#..................#",
    "#..................#",
    "#.....^^..^^.......#",
    "#..............F...#",
    "####################"
  ]
];
var T = 32;
var START_LEVEL = ${Math.max(1, Math.min(3, Number(level)))};
var CHARACTER = ${JSON.stringify(character)};
var GRAVITY = ${(0.4 + gravity * 0.05).toFixed(2)};
var JUMP = -9;
var K = window.KIDLAB || {};
var canvas = document.getElementById("stage");
var ctx = canvas.getContext("2d");
var levelEl = document.getElementById("level");
var keys = { left: false, right: false, jump: false };
var map = [];
var rows = 0;
var cols = 0;
var flag = { col: 0, row: 0 };
var player = { x: 0, y: 0, w: 24, h: 24, vx: 0, vy: 0, onGround: false };
var current = START_LEVEL - 1;
function isSolid(col, row) {
  if (col < 0 || row < 0 || col >= cols || row >= rows) return true;
  return map[row][col] === "#";
}
function loadLevel(index) {
  current = index;
  map = LEVELS[index % LEVELS.length].slice();
  rows = map.length;
  cols = 0;
  for (var r = 0; r < rows; r = r + 1) cols = Math.max(cols, map[r].length);
  canvas.width = cols * T;
  canvas.height = rows * T;
  for (var y = 0; y < rows; y = y + 1) {
    for (var x = 0; x < cols; x = x + 1) {
      var ch = map[y].charAt(x);
      if (ch === "S") { player.x = x * T + (T - player.w) / 2; player.y = y * T + (T - player.h); }
      if (ch === "F") { flag.col = x; flag.row = y; }
    }
  }
  player.vx = 0;
  player.vy = 0;
  levelEl.textContent = "Level " + (index % LEVELS.length + 1);
}
function respawn() {
  for (var y = 0; y < rows; y = y + 1) {
    for (var x = 0; x < cols; x = x + 1) {
      if (map[y].charAt(x) === "S") { player.x = x * T + (T - player.w) / 2; player.y = y * T + (T - player.h); }
    }
  }
  player.vx = 0;
  player.vy = 0;
}
function moveX(dx) {
  player.x = player.x + dx;
  var top = Math.floor(player.y / T), bottom = Math.floor((player.y + player.h - 1) / T);
  if (dx > 0) {
    var right = Math.floor((player.x + player.w - 1) / T);
    for (var r = top; r <= bottom; r = r + 1) if (isSolid(right, r)) { player.x = right * T - player.w; break; }
  } else if (dx < 0) {
    var left = Math.floor(player.x / T);
    for (var r2 = top; r2 <= bottom; r2 = r2 + 1) if (isSolid(left, r2)) { player.x = (left + 1) * T; break; }
  }
}
function moveY(dy) {
  player.y = player.y + dy;
  var left = Math.floor(player.x / T), right = Math.floor((player.x + player.w - 1) / T);
  if (dy > 0) {
    var bottom = Math.floor((player.y + player.h - 1) / T);
    for (var c = left; c <= right; c = c + 1) if (isSolid(c, bottom)) { player.y = bottom * T - player.h; player.vy = 0; player.onGround = true; break; }
  } else if (dy < 0) {
    var top = Math.floor(player.y / T);
    for (var c2 = left; c2 <= right; c2 = c2 + 1) if (isSolid(c2, top)) { player.y = (top + 1) * T; player.vy = 0; break; }
  }
}
function update() {
  if (keys.left) player.vx = Math.max(-4, player.vx - 0.6);
  else if (keys.right) player.vx = Math.min(4, player.vx + 0.6);
  else player.vx = player.vx * 0.8;
  if (keys.jump && player.onGround) { player.vy = JUMP; player.onGround = false; }
  player.vy = Math.min(14, player.vy + GRAVITY);
  player.onGround = false;
  moveX(player.vx);
  moveY(player.vy);
  var centerCol = Math.floor((player.x + player.w / 2) / T);
  var feetRow = Math.floor((player.y + player.h - 1) / T);
  if ((map[feetRow] && map[feetRow].charAt(centerCol) === "^") || player.y > rows * T) { respawn(); return; }
  if (Math.floor((player.x + player.w / 2) / T) === flag.col && Math.floor((player.y + player.h / 2) / T) === flag.row) {
    loadLevel(current + 1);
  }
}
function draw() {
  ctx.fillStyle = "#1e3a5f";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (var y = 0; y < rows; y = y + 1) {
    for (var x = 0; x < cols; x = x + 1) {
      var ch = map[y].charAt(x);
      if (ch === "#") { ctx.fillStyle = "#475569"; ctx.fillRect(x * T, y * T, T, T); }
      if (ch === "^") { ctx.fillStyle = "#111827"; ctx.fillRect(x * T, y * T + T - 8, T, 8); }
    }
  }
  ctx.font = (T - 4) + "px serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("🚩", flag.col * T + T / 2, flag.row * T + T / 2);
  ctx.font = (T - 4) + "px serif";
  ctx.fillText(CHARACTER, player.x + player.w / 2, player.y + player.h / 2);
}
function loop() { update(); draw(); requestAnimationFrame(loop); }
window.addEventListener("keydown", function (e) {
  if (e.key === "ArrowLeft" || e.key === "a") keys.left = true;
  if (e.key === "ArrowRight" || e.key === "d") keys.right = true;
  if (e.key === " " || e.key === "ArrowUp" || e.key === "w") { keys.jump = true; e.preventDefault(); }
});
window.addEventListener("keyup", function (e) {
  if (e.key === "ArrowLeft" || e.key === "a") keys.left = false;
  if (e.key === "ArrowRight" || e.key === "d") keys.right = false;
  if (e.key === " " || e.key === "ArrowUp" || e.key === "w") keys.jump = false;
});
canvas.addEventListener("pointerdown", function () { canvas.focus(); });
loadLevel(current);
loop();
console.log("Platformer ready. Edit a LEVELS string to change the level.");`;

  return { html, css, js };
}

const platformerKit = platformerKitFiles(PLATFORMER_DEFAULTS);

// The gallery list. `apps/web/scripts/check-templates.ts` gates its invariants
// in CI (fragment HTML, valid JS, no banned APIs, unique ids, label coverage,
// and the mirror in apps/api/src/routes/config.ts). Keep the two lists in sync.
export const TEMPLATES: StarterTemplate[] = [
  {
    id: "blank-web-app",
    title: "Blank Web App",
    description: "Start from a clean page with a heading, a button, and a friendly welcome.",
    tier: "explorer",
    emoji: "🧩",
    files: blankWebApp,
  },
  {
    id: "canvas-arcade",
    title: "2D Canvas Arcade Game",
    description: "Move a square around a canvas and collect glowing coins.",
    tier: "builder",
    emoji: "🕹️",
    files: canvasArcade,
    needsKeyboard: true,
    knobs: {
      specs: [
        {
          kind: "choice",
          id: "background",
          label: "Background colour",
          hint: "Pick the world your character plays in.",
          options: EXPLORER_BACKGROUNDS.map((bg) => ({
            value: bg.value,
            label: bg.label,
            swatch: bg.value,
          })),
          default: defaultExplorerOptions.background,
        },
        {
          kind: "choice",
          id: "character",
          label: "Your character",
          hint: "Who is exploring today?",
          options: EXPLORER_CHARACTERS.map((emoji) => ({ value: emoji, label: emoji })),
          default: defaultExplorerOptions.character,
        },
        {
          kind: "slider",
          id: "speed",
          label: "Speed",
          hint: "How fast the character moves.",
          min: 1,
          max: 10,
          step: 1,
          default: defaultExplorerOptions.speed,
        },
        {
          kind: "slider",
          id: "gravity",
          label: "Gravity",
          hint: "How strongly the ground pulls down.",
          min: 1,
          max: 10,
          step: 1,
          default: defaultExplorerOptions.gravity,
        },
        {
          kind: "slider",
          id: "size",
          label: "Character size",
          hint: "Make your hero big or small.",
          min: 24,
          max: 64,
          step: 4,
          default: defaultExplorerOptions.size,
        },
        {
          kind: "toggle",
          id: "jump",
          label: "Jumping",
          hint: "Can your character jump?",
          default: defaultExplorerOptions.rules.jump,
        },
        {
          kind: "toggle",
          id: "coins",
          label: "Collect coins",
          hint: "Show coins to collect.",
          default: defaultExplorerOptions.rules.coins,
        },
        {
          kind: "toggle",
          id: "walls",
          label: "Bounce off walls",
          hint: "Stay inside the screen edges.",
          default: defaultExplorerOptions.rules.walls,
        },
      ],
      generate: (values) => explorerTemplate(explorerValuesToOptions(values)),
    },
  },
  {
    id: "interactive-story",
    title: "Interactive Story",
    description: "Build a choose-your-path adventure with branching buttons.",
    tier: "explorer",
    emoji: "📖",
    files: interactiveStory,
  },
  {
    id: "silly-sound-machine",
    title: "Silly Sound Machine",
    description: "Six big pads. Tap one and hear a silly noise.",
    tier: "explorer",
    emoji: "🎹",
    files: sillySoundMachine,
    knobs: {
      specs: [
        {
          kind: "choice",
          id: "soundSet",
          label: "Sound set",
          hint: "Pick the kind of noise.",
          options: [
            { value: "boing", label: "Boing" },
            { value: "bloop", label: "Bloop" },
            { value: "chime", label: "Chime" },
            { value: "zap", label: "Zap" },
          ],
          default: "boing",
        },
        {
          kind: "choice",
          id: "padCount",
          label: "Pads",
          hint: "How many pads to show.",
          options: [
            { value: "4", label: "4" },
            { value: "6", label: "6" },
            { value: "9", label: "9" },
          ],
          default: "6",
        },
        {
          kind: "choice",
          id: "theme",
          label: "Theme",
          hint: "Pick the colours.",
          options: [
            { value: "candy", label: "Candy", swatch: "#fdf2f8" },
            { value: "space", label: "Space", swatch: "#0b1026" },
            { value: "forest", label: "Forest", swatch: "#ecfdf5" },
          ],
          default: "candy",
        },
        {
          kind: "toggle",
          id: "echo",
          label: "Echo",
          hint: "Play a second quieter note.",
          default: false,
        },
      ],
      generate: sillySoundMachineFiles,
    },
  },
  {
    id: "tap-pet",
    title: "Tap Pet",
    description: "Tap your pet to make it happy. Ignore it and it gets sleepy.",
    tier: "explorer",
    emoji: "🐱",
    files: tapPet,
    knobs: {
      specs: [
        {
          kind: "choice",
          id: "pet",
          label: "Your pet",
          hint: "Who is happy to see you?",
          options: [
            { value: "🐱", label: "Cat" },
            { value: "🐶", label: "Dog" },
            { value: "🦄", label: "Unicorn" },
            { value: "🐢", label: "Turtle" },
            { value: "🦖", label: "Dino" },
          ],
          default: "🐱",
        },
        {
          kind: "choice",
          id: "reaction",
          label: "Reaction",
          hint: "What floats up when you tap?",
          options: [
            { value: "hearts", label: "Hearts" },
            { value: "stars", label: "Stars" },
            { value: "bubbles", label: "Bubbles" },
            { value: "confetti", label: "Confetti" },
          ],
          default: "hearts",
        },
        {
          kind: "toggle",
          id: "squeak",
          label: "Squeak",
          hint: "Make a little sound when tapped.",
          default: true,
        },
        {
          kind: "toggle",
          id: "sleepy",
          label: "Gets sleepy",
          hint: "Droop if you leave it alone.",
          default: true,
        },
      ],
      generate: tapPetFiles,
    },
  },
  {
    id: "pop-the-bubbles",
    title: "Pop the Bubbles",
    description: "Pop the bubbles before they float away.",
    tier: "explorer",
    emoji: "🫧",
    files: popTheBubbles,
    knobs: {
      specs: [
        {
          kind: "slider",
          id: "spawnSpeed",
          label: "Spawn speed",
          hint: "How quickly new bubbles appear.",
          min: 1,
          max: 10,
          step: 1,
          default: 4,
        },
        {
          kind: "slider",
          id: "bubbleSize",
          label: "Bubble size",
          hint: "Big bubbles are easier to pop.",
          min: 24,
          max: 64,
          step: 4,
          default: 40,
        },
        {
          kind: "choice",
          id: "colourSet",
          label: "Colours",
          hint: "Pick the bubble colours.",
          options: [
            { value: "sea", label: "Sea", swatch: "#38bdf8" },
            { value: "candy", label: "Candy", swatch: "#f472b6" },
            { value: "mono", label: "Mono", swatch: "#94a3b8" },
          ],
          default: "sea",
        },
        {
          kind: "toggle",
          id: "speedsUp",
          label: "Speeds up",
          hint: "Get a little faster every 10 pops.",
          default: true,
        },
        {
          kind: "toggle",
          id: "sound",
          label: "Sound",
          hint: "Play a pop sound.",
          default: true,
        },
      ],
      generate: popTheBubblesFiles,
    },
  },
  {
    id: "dress-up-doll",
    title: "Dress-Up Doll",
    description: "Change the hair, the top, and the shoes.",
    tier: "explorer",
    emoji: "🎀",
    files: dressUpDoll,
    knobs: {
      specs: [
        {
          kind: "choice",
          id: "base",
          label: "Character",
          hint: "Who are you dressing up?",
          options: [
            { value: "kid", label: "Kid" },
            { value: "cat", label: "Cat" },
            { value: "robot", label: "Robot" },
          ],
          default: "kid",
        },
        {
          kind: "choice",
          id: "wardrobe",
          label: "Wardrobe",
          hint: "Pick the clothes to mix.",
          options: [
            { value: "space", label: "Space" },
            { value: "animals", label: "Animals" },
            { value: "fantasy", label: "Fantasy" },
            { value: "food", label: "Food" },
          ],
          default: "space",
        },
        {
          kind: "toggle",
          id: "showHair",
          label: "Hair",
          hint: "Show the hair row.",
          default: true,
        },
        {
          kind: "toggle",
          id: "showTop",
          label: "Top",
          hint: "Show the top row.",
          default: true,
        },
        {
          kind: "toggle",
          id: "showBottom",
          label: "Bottom",
          hint: "Show the bottom row.",
          default: true,
        },
        {
          kind: "toggle",
          id: "showShoes",
          label: "Shoes",
          hint: "Show the shoes row.",
          default: true,
        },
        {
          kind: "toggle",
          id: "showFace",
          label: "Face",
          hint: "Show the face row.",
          default: true,
        },
        {
          kind: "toggle",
          id: "surprise",
          label: "Surprise button",
          hint: "Show a button that mixes everything.",
          default: true,
        },
      ],
      generate: dressUpDollFiles,
    },
  },
  {
    id: "sticker-scene",
    title: "Sticker Scene",
    description: "Pick a sticker. Tap the sky. Make a picture.",
    tier: "explorer",
    emoji: "⭐",
    files: stickerScene,
    knobs: {
      specs: [
        {
          kind: "choice",
          id: "scene",
          label: "Scene",
          hint: "Choose your background.",
          options: [
            { value: "sky", label: "Sky", swatch: "#bae6fd" },
            { value: "beach", label: "Beach", swatch: "#fde68a" },
            { value: "room", label: "Room", swatch: "#fbcfe8" },
            { value: "space", label: "Space", swatch: "#312e81" },
          ],
          default: "sky",
        },
        {
          kind: "choice",
          id: "tray",
          label: "Sticker tray",
          hint: "Pick a set of stickers.",
          options: [
            { value: "space", label: "Space" },
            { value: "sea", label: "Sea" },
            { value: "sweets", label: "Sweets" },
            { value: "bugs", label: "Bugs" },
          ],
          default: "space",
        },
        {
          kind: "slider",
          id: "stickerSize",
          label: "Sticker size",
          hint: "How big each sticker is.",
          min: 24,
          max: 72,
          step: 4,
          default: 48,
        },
        {
          kind: "toggle",
          id: "allowRepeats",
          label: "Allow repeats",
          hint: "Use the same sticker more than once.",
          default: true,
        },
      ],
      generate: stickerSceneFiles,
    },
  },
  {
    id: "weather-window",
    title: "Weather Window",
    description: "Pick the weather. Watch your friend react.",
    tier: "both",
    emoji: "🌦️",
    files: weatherWindow,
    knobs: {
      specs: [
        {
          kind: "choice",
          id: "animal",
          label: "Animal",
          hint: "Who is in the window?",
          options: [
            { value: "🐱", label: "Cat" },
            { value: "🐶", label: "Dog" },
            { value: "🐸", label: "Frog" },
          ],
          default: "🐱",
        },
        {
          kind: "choice",
          id: "palette",
          label: "Palette",
          hint: "How bright is the day?",
          options: [
            { value: "day", label: "Day" },
            { value: "dusk", label: "Dusk" },
            { value: "snow", label: "Snow" },
          ],
          default: "day",
        },
        {
          kind: "choice",
          id: "fifthState",
          label: "Fifth weather",
          hint: "Add one more weather button.",
          options: [
            { value: "wind", label: "Wind" },
            { value: "rainbow", label: "Rainbow" },
            { value: "none", label: "None" },
          ],
          default: "none",
        },
        {
          kind: "toggle",
          id: "captions",
          label: "Captions",
          hint: "Show a sentence about the weather.",
          default: true,
        },
      ],
      generate: weatherWindowFiles,
    },
  },
  {
    id: "bug-hunt-fixer",
    title: "Bug Hunt Fixer",
    description: "Three broken apps. Find the bug and fix it.",
    tier: "builder",
    emoji: "🐞",
    files: bugHuntFixer,
    knobs: {
      specs: [
        {
          kind: "toggle",
          id: "hint",
          label: "Show hints",
          hint: "Show a clue for the bug.",
          default: true,
        },
        {
          kind: "toggle",
          id: "highlight",
          label: "Highlight the line",
          hint: "Show the buggy line. Off means you must find it.",
          default: false,
        },
      ],
      generate: bugHuntFixerFiles,
    },
  },
  {
    id: "quiz-show",
    title: "Quiz Show",
    description: "Ask a question. Pick the right answer and learn why.",
    tier: "both",
    emoji: "❓",
    files: quizShow,
    knobs: {
      specs: [
        {
          kind: "choice",
          id: "set",
          label: "Questions",
          hint: "Pick a question set.",
          options: [
            { value: "true-false", label: "True or false" },
            { value: "animals", label: "Animals" },
            { value: "maths", label: "Maths" },
            { value: "about-me", label: "About me" },
          ],
          default: "true-false",
        },
        {
          kind: "toggle",
          id: "timer",
          label: "Timer",
          hint: "Give each question 20 seconds.",
          default: false,
        },
        {
          kind: "toggle",
          id: "sound",
          label: "Sound",
          hint: "Play a sound for right and wrong.",
          default: true,
        },
      ],
      generate: quizShowFiles,
    },
  },
  {
    id: "prompt-lab",
    title: "Prompt Lab",
    description: "Train a tiny model and watch it get it wrong.",
    tier: "builder",
    emoji: "🧠",
    files: promptLab,
    knobs: {
      specs: [
        {
          kind: "choice",
          id: "set",
          label: "Training set",
          hint: "Pick the examples the model learns from.",
          options: [
            { value: "starter", label: "Starter" },
            { value: "fruit", label: "Fruit" },
            { value: "animals", label: "Animals" },
          ],
          default: "starter",
        },
        {
          kind: "toggle",
          id: "useColour",
          label: "Use colour",
          hint: "Let the model look at colour.",
          default: true,
        },
        {
          kind: "toggle",
          id: "useShape",
          label: "Use shape",
          hint: "Let the model look at shape.",
          default: true,
        },
        {
          kind: "toggle",
          id: "useSize",
          label: "Use size",
          hint: "Let the model look at size.",
          default: true,
        },
        {
          kind: "toggle",
          id: "useSound",
          label: "Use sound",
          hint: "Let the model look at sound.",
          default: true,
        },
        {
          kind: "slider",
          id: "threshold",
          label: "Sureness threshold",
          hint: "Below this, the model says it is not sure.",
          min: 0.4,
          max: 0.9,
          step: 0.1,
          default: 0.7,
        },
        {
          kind: "toggle",
          id: "showConfidence",
          label: "Show confidence",
          hint: "Show the confidence bar.",
          default: true,
        },
      ],
      generate: promptLabFiles,
    },
  },
  {
    id: "fireworks-lab",
    title: "Fireworks Lab",
    description: "Tap the sky and blow up a firework.",
    tier: "builder",
    emoji: "🎆",
    files: fireworksLab,
    knobs: {
      specs: [
        {
          kind: "choice",
          id: "burst",
          label: "Burst style",
          hint: "How the sparks fly out.",
          options: [
            { value: "ring", label: "Ring" },
            { value: "willow", label: "Willow" },
            { value: "crackle", label: "Crackle" },
          ],
          default: "ring",
        },
        {
          kind: "slider",
          id: "gravity",
          label: "Gravity",
          hint: "How fast the sparks fall.",
          min: 0,
          max: 10,
          step: 1,
          default: 3,
        },
        {
          kind: "slider",
          id: "sparks",
          label: "Sparks",
          hint: "How many sparks per burst.",
          min: 30,
          max: 120,
          step: 10,
          default: 60,
        },
        {
          kind: "toggle",
          id: "trails",
          label: "Trails",
          hint: "Leave glowing streaks behind.",
          default: true,
        },
        {
          kind: "toggle",
          id: "autoLaunch",
          label: "Auto launch",
          hint: "Fire a rocket now and then.",
          default: false,
        },
      ],
      generate: fireworksLabFiles,
    },
  },
  {
    id: "beat-machine",
    title: "Beat Machine",
    description: "Tap squares. Press play. Make a beat.",
    tier: "builder",
    emoji: "🥁",
    files: beatMachine,
    knobs: {
      specs: [
        {
          kind: "choice",
          id: "kit",
          label: "Drum kit",
          hint: "Pick the sounds.",
          options: [
            { value: "drums", label: "Drums" },
            { value: "bells", label: "Bells" },
            { value: "bloops", label: "Bloops" },
          ],
          default: "drums",
        },
        {
          kind: "choice",
          id: "grid",
          label: "Grid",
          hint: "How many rows and steps.",
          options: [
            { value: "4x8", label: "4 × 8" },
            { value: "4x16", label: "4 × 16" },
            { value: "5x8", label: "5 × 8" },
          ],
          default: "4x8",
        },
        {
          kind: "slider",
          id: "tempo",
          label: "Tempo",
          hint: "Beats per minute.",
          min: 60,
          max: 160,
          step: 5,
          default: 100,
        },
        {
          kind: "toggle",
          id: "swing",
          label: "Swing",
          hint: "Give the beat a bouncy feel.",
          default: false,
        },
      ],
      generate: beatMachineFiles,
    },
  },
  {
    id: "pixel-art",
    title: "Pixel Art Studio",
    description: "Paint a tiny grid and make a sprite.",
    tier: "builder",
    emoji: "🎨",
    files: pixelArt,
    knobs: {
      specs: [
        {
          kind: "choice",
          id: "grid",
          label: "Grid size",
          hint: "How many little squares.",
          options: [
            { value: "8", label: "8 × 8" },
            { value: "16", label: "16 × 16" },
            { value: "32", label: "32 × 32" },
          ],
          default: "16",
        },
        {
          kind: "choice",
          id: "palette",
          label: "Palette",
          hint: "Pick the colours.",
          options: [
            { value: "bright", label: "Bright", swatch: "#ef4444" },
            { value: "pastel", label: "Pastel", swatch: "#fca5a5" },
            { value: "gameboy", label: "Game Boy", swatch: "#8bac0f" },
          ],
          default: "bright",
        },
        {
          kind: "toggle",
          id: "mirror",
          label: "Mirror",
          hint: "Paint both sides at once.",
          default: false,
        },
        {
          kind: "toggle",
          id: "animatePreview",
          label: "Animate preview",
          hint: "Make the preview bounce.",
          default: true,
        },
      ],
      generate: pixelArtFiles,
    },
  },
  {
    id: "platformer-kit",
    title: "Platformer Kit",
    description: "Run, jump, grab the coins, reach the flag.",
    tier: "builder",
    emoji: "🏃",
    files: platformerKit,
    needsKeyboard: true,
    knobs: {
      specs: [
        {
          kind: "choice",
          id: "level",
          label: "Level",
          hint: "Which level to start on.",
          options: [
            { value: "1", label: "1" },
            { value: "2", label: "2" },
            { value: "3", label: "3" },
          ],
          default: "1",
        },
        {
          kind: "choice",
          id: "character",
          label: "Character",
          hint: "Who runs and jumps?",
          options: [
            { value: "🐸", label: "Frog" },
            { value: "🚀", label: "Rocket" },
            { value: "🐱", label: "Cat" },
          ],
          default: "🐸",
        },
        {
          kind: "slider",
          id: "gravity",
          label: "Gravity",
          hint: "How strongly you fall.",
          min: 1,
          max: 10,
          step: 1,
          default: 5,
        },
      ],
      generate: platformerKitFiles,
    },
  },
];

/**
 * Templates we no longer offer in the gallery. Their `PROJECT_KINDS` entries
 * stay so existing projects still read the right label (e.g. "Chatbot"), and
 * `check-templates.ts` asserts they are absent from `TEMPLATES` but labelled.
 */
export const RETIRED_TEMPLATE_IDS = ["ai-prompt-tester", "mini-chatbot"] as const;

/**
 * Lessons that have an honest make-side continuation. Exactly these ten — the
 * other nine lessons are puzzles with no template that honestly continues them.
 * `check-templates.ts` asserts every key is a real lesson slug and every value
 * is a real gallery id.
 */
export const LESSON_TEMPLATE_LINKS: Record<string, string> = {
  "how-apps-work": "weather-window",
  "game-loop-physics": "canvas-arcade",
  "when-it-happens": "silly-sound-machine",
  "again-and-again": "beat-machine",
  "remembering-things": "pop-the-bubbles",
  "logic-state-debugging": "bug-hunt-fixer",
  "how-ai-learns": "prompt-lab",
  "prompt-engineering": "prompt-lab",
  "first-agentic-build": "platformer-kit",
  "truth-and-rules": "quiz-show",
};

/** Kid-facing tier badge. `both` used to render as "Builder" — it is all ages. */
export function tierBadge(tier: LessonTier): string {
  if (tier === "explorer") return "Explorer";
  if (tier === "builder") return "Builder";
  return "All ages";
}

export function getTemplate(id: string): StarterTemplate | undefined {
  return TEMPLATES.find((template) => template.id === id);
}

// Exported so apps/web/scripts/check-templates.ts can assert every gallery id
// has a kid-facing label (a missing entry renders "Starter project").
export const PROJECT_KINDS: Record<string, string> = {
  "blank-web-app": "Web app starter",
  "canvas-arcade": "Arcade game",
  "interactive-story": "Story",
  "ai-prompt-tester": "Prompt tester",
  "mini-chatbot": "Chatbot",
  "silly-sound-machine": "Sound machine",
  "tap-pet": "Tap pet",
  "pop-the-bubbles": "Bubble pop",
  "dress-up-doll": "Dress-up doll",
  "sticker-scene": "Sticker scene",
  "weather-window": "Weather window",
  "bug-hunt-fixer": "Bug hunt",
  "quiz-show": "Quiz show",
  "prompt-lab": "Prompt lab",
  "fireworks-lab": "Fireworks lab",
  "beat-machine": "Beat machine",
  "pixel-art": "Pixel art",
  "platformer-kit": "Platformer",
};

/** Human label for a project's template id — never show `lesson:*` to a child. */
export function templateLabel(id: string): string {
  if (id.startsWith("lesson:")) return "Lesson starter";
  return PROJECT_KINDS[id] ?? "Starter project";
}

