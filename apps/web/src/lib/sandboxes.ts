import type { ProjectFiles } from "@/lib/api";

/**
 * The four learning-flow sandboxes (docs/PLAN-LEARNING-FLOW.md §4).
 *
 * Each one is an ordinary `StarterTemplate` file trio that reuses a Play
 * vocabulary: Turtle Studio speaks Forward/Turn/Repeat like the turtle puzzles,
 * Step Sequencer orders steps like the sequence puzzles, Rule Playground builds
 * WHEN/THEN rules like the rule worlds, and Page Builder stacks boxes like the
 * HTML-box puzzles. They live here rather than inline in templates.ts because
 * each is big enough to want its own header.
 *
 * House rules (checked by `check:templates`): fragment html, inline css/js, no
 * external assets, no banned APIs, KIDLAB prelude only for sound, movement
 * replaced when the reader prefers reduced motion, and one obvious extension seam
 * marked with "SEAM:" in the source.
 */

export function turtleStudioFiles(grid: number): ProjectFiles {
  const safeGrid = Number.isFinite(grid) ? Math.min(13, Math.max(5, Math.round(grid))) : 9;

  const html = `<main class="studio">
  <h1>Turtle Studio</h1>
  <p class="hint">Tap a command to add it. Press Run to watch the turtle go.</p>

  <div class="palette" id="palette" role="group" aria-label="Turtle commands">
    <button type="button" data-op="forward" data-steps="1">Forward 1</button>
    <button type="button" data-op="forward" data-steps="3">Forward 3</button>
    <button type="button" data-op="turn" data-dir="left">Turn left</button>
    <button type="button" data-op="turn" data-dir="right">Turn right</button>
    <button type="button" data-op="repeat" class="accent">Repeat 4×</button>
  </div>

  <canvas id="stage" width="360" height="360" aria-label="Turtle drawing"></canvas>

  <div class="bar">
    <button type="button" id="run" class="go">Run</button>
    <button type="button" id="reset">Start over</button>
    <button type="button" id="out" class="hidden">Done with repeat</button>
  </div>

  <ol id="program" class="program" aria-label="Your program"></ol>
  <p id="empty" class="empty">Your program is empty. Add a Forward to begin.</p>

  <details class="peek">
    <summary>Peek at the code</summary>
    <pre id="peek"></pre>
  </details>
</main>`;

  const css = `* { box-sizing: border-box; }
body {
  margin: 0;
  padding: 16px;
  font-family: system-ui, sans-serif;
  background: #eef2ff;
  color: #1e1b4b;
}
.studio { max-width: 640px; margin: 0 auto; display: flex; flex-direction: column; gap: 12px; }
h1 { margin: 0; font-size: clamp(20px, 5vw, 30px); }
.hint { margin: 0; color: #4338ca; }
.palette { display: flex; flex-wrap: wrap; gap: 8px; }
.palette button, .bar button {
  min-height: 44px;
  padding: 8px 14px;
  font-size: 15px;
  font-weight: 800;
  border: 2px solid #4338ca;
  border-radius: 12px;
  background: #fff;
  color: #312e81;
  cursor: pointer;
}
.palette button.accent { background: #fde68a; border-color: #b45309; color: #7c2d12; }
.bar { display: flex; flex-wrap: wrap; gap: 8px; }
.bar button.go { background: #4f46e5; border-color: #4f46e5; color: #fff; }
canvas { width: 100%; max-width: 360px; height: auto; border-radius: 16px; background: #fff; border: 2px solid #c7d2fe; }
.program { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
.program li {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 10px;
  background: #fff;
  border: 2px solid #c7d2fe;
  font-weight: 700;
  font-size: 14px;
}
.program li.repeat-row { background: #fef3c7; border-color: #fbbf24; }
.program li.nested { margin-left: 22px; }
.program button { margin-left: auto; border: 0; background: none; font-size: 17px; cursor: pointer; color: #b91c1c; }
.empty { margin: 0; color: #4338ca; font-size: 14px; }
.hidden { display: none; }
.peek summary { cursor: pointer; font-weight: 800; font-size: 14px; color: #4338ca; }
.peek pre { overflow-x: auto; padding: 10px; border-radius: 10px; background: #1e1b4b; color: #e0e7ff; font-size: 12px; }
@media (prefers-reduced-motion: reduce) { .palette button, .bar button { transition: none; } }`;

  const js = `var GRID = ${safeGrid};
var step = 360 / GRID;
var canvas = document.getElementById("stage");
var ctx = canvas.getContext("2d");
var program = [];
var openRepeat = null;
var reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

function startTurtle() {
  return { x: Math.floor(GRID / 2), y: Math.floor(GRID / 2), dir: 0 };
}
var turtle = startTurtle();
var points = [{ x: turtle.x, y: turtle.y }];
var timer = null;
var KID = window.KIDLAB || {};
// Hard ceiling on replayed commands so a crafted nested-repeat state can never
// expand into a long synchronous loop at load or on Run.
var MAX_FLAT = 5000;

function saveState() {
  if (typeof KID.saveState !== "function") return;
  KID.saveState({ program: program, drawn: points.length > 1 });
}

function cleanList(list, depth) {
  var out = [];
  if (!Array.isArray(list)) return out;
  var level = depth || 0;
  for (var i = 0; i < list.length && out.length < 200; i++) {
    var cmd = list[i];
    if (!cmd || typeof cmd !== "object") continue;
    if (cmd.op === "forward") {
      var steps = Number(cmd.steps);
      if (!isFinite(steps)) continue;
      out.push({ op: "forward", steps: Math.max(0, Math.min(200, Math.round(steps))) });
    } else if (cmd.op === "turn") {
      out.push({ op: "turn", dir: cmd.dir === "left" ? "left" : "right" });
    } else if (cmd.op === "repeat") {
      var times = Number(cmd.times);
      out.push({
        op: "repeat",
        times: isFinite(times) ? Math.max(0, Math.min(50, Math.round(times))) : 4,
        // UI-built programs are at most two levels deep; save state cannot nest
        // repeat bodies further without risking exponential flatten() expansion.
        body: level < 2 ? cleanList(cmd.body, level + 1) : []
      });
    }
  }
  return out;
}

function restoreState() {
  var saved = KID.initialState;
  if (!saved || typeof saved !== "object" || !Array.isArray(saved.program)) return;
  program = cleanList(saved.program, 0);
  if (saved.drawn) {
    var flat = flatten(program, []);
    turtle = startTurtle();
    points = [{ x: turtle.x, y: turtle.y }];
    for (var i = 0; i < flat.length; i++) apply(flat[i]);
  }
}

function mid(cell) { return cell * step + step / 2; }

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = "#e0e7ff";
  ctx.lineWidth = 1;
  for (var i = 0; i <= GRID; i++) {
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step, canvas.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i * step);
    ctx.lineTo(canvas.width, i * step);
    ctx.stroke();
  }
  ctx.strokeStyle = "#4f46e5";
  ctx.lineWidth = step / 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (var p = 0; p < points.length; p++) {
    var px = mid(points[p].x);
    var py = mid(points[p].y);
    if (p === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  var tx = mid(turtle.x);
  var ty = mid(turtle.y);
  var angle = turtle.dir * Math.PI / 2;
  ctx.fillStyle = "#b45309";
  ctx.beginPath();
  ctx.moveTo(tx + Math.cos(angle) * step * 0.4, ty + Math.sin(angle) * step * 0.4);
  ctx.lineTo(tx + Math.cos(angle + 2.5) * step * 0.35, ty + Math.sin(angle + 2.5) * step * 0.35);
  ctx.lineTo(tx + Math.cos(angle - 2.5) * step * 0.35, ty + Math.sin(angle - 2.5) * step * 0.35);
  ctx.closePath();
  ctx.fill();
}

function flatten(list, out) {
  for (var i = 0; i < list.length; i++) {
    var cmd = list[i];
    if (cmd.op === "repeat") {
      for (var n = 0; n < cmd.times && out.length < MAX_FLAT; n++) flatten(cmd.body, out);
    } else if (out.length < MAX_FLAT) {
      out.push(cmd);
    }
  }
  return out;
}

function apply(cmd) {
  if (cmd.op === "forward") {
    var dx = turtle.dir === 0 ? 1 : turtle.dir === 2 ? -1 : 0;
    var dy = turtle.dir === 1 ? 1 : turtle.dir === 3 ? -1 : 0;
    for (var s = 0; s < cmd.steps; s++) {
      turtle.x = Math.min(GRID - 1, Math.max(0, turtle.x + dx));
      turtle.y = Math.min(GRID - 1, Math.max(0, turtle.y + dy));
      points.push({ x: turtle.x, y: turtle.y });
    }
  } else if (cmd.op === "turn") {
    turtle.dir = (turtle.dir + (cmd.dir === "left" ? 3 : 1)) % 4;
  }
}

function run() {
  var flat = flatten(program, []);
  if (!flat.length) return;
  if (timer) clearInterval(timer);
  turtle = startTurtle();
  points = [{ x: turtle.x, y: turtle.y }];
  draw();
  if (reduce) {
    for (var i = 0; i < flat.length; i++) apply(flat[i]);
    draw();
    saveState();
    console.log("Ran " + flat.length + " step(s) at once (reduced motion).");
    return;
  }
  var at = 0;
  timer = setInterval(function () {
    apply(flat[at]);
    at += 1;
    draw();
    if (at >= flat.length) {
      clearInterval(timer);
      timer = null;
      saveState();
      console.log("Ran " + flat.length + " step(s).");
    }
  }, 220);
}

function label(cmd) {
  if (cmd.op === "forward") return "Forward " + cmd.steps;
  if (cmd.op === "turn") return cmd.dir === "left" ? "Turn left" : "Turn right";
  return "Repeat " + cmd.times + "×";
}

function render() {
  var list = document.getElementById("program");
  list.innerHTML = "";
  var rows = [];
  (function walk(items, depth) {
    for (var i = 0; i < items.length; i++) {
      rows.push({ cmd: items[i], depth: depth });
      if (items[i].op === "repeat") walk(items[i].body, depth + 1);
    }
  })(program, 0);
  for (var r = 0; r < rows.length; r++) {
    var li = document.createElement("li");
    var classes = [];
    if (rows[r].depth) classes.push("nested");
    if (rows[r].cmd.op === "repeat") classes.push("repeat-row");
    li.className = classes.join(" ");
    li.textContent = label(rows[r].cmd);
    var remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "✕";
    remove.setAttribute("aria-label", "Remove " + label(rows[r].cmd));
    (function (cmd) {
      remove.addEventListener("click", function () {
        drop(program, cmd);
        // Removing a row may detach the block that is currently receiving commands
        // (the open repeat itself, or its parent), so close the scope every time.
        openRepeat = null;
        render();
        saveState();
      });
    })(rows[r].cmd);
    li.appendChild(remove);
    list.appendChild(li);
  }
  document.getElementById("empty").classList.toggle("hidden", rows.length > 0);
  document.getElementById("out").classList.toggle("hidden", openRepeat === null);
  document.getElementById("peek").textContent = JSON.stringify(program, null, 2);
}

function drop(items, target) {
  for (var i = items.length - 1; i >= 0; i--) {
    if (items[i] === target) items.splice(i, 1);
    else if (items[i].op === "repeat") drop(items[i].body, target);
  }
}

function add(cmd) {
  if (openRepeat) openRepeat.body.push(cmd);
  else program.push(cmd);
  render();
  saveState();
}

document.getElementById("palette").addEventListener("click", function (event) {
  var button = event.target.closest ? event.target.closest("button") : null;
  if (!button) return;
  var op = button.getAttribute("data-op");
  if (op === "forward") add({ op: "forward", steps: Number(button.getAttribute("data-steps")) });
  if (op === "turn") add({ op: "turn", dir: button.getAttribute("data-dir") });
  if (op === "repeat") {
    // SEAM: a new command is one more branch here plus one palette button.
    // One level of repeat only: a new block always starts at the top level.
    openRepeat = null;
    var block = { op: "repeat", times: 4, body: [] };
    add(block);
    openRepeat = block;
    render();
  }
});

document.getElementById("run").addEventListener("click", run);
document.getElementById("reset").addEventListener("click", function () {
  program = [];
  openRepeat = null;
  if (timer) clearInterval(timer);
  timer = null;
  turtle = startTurtle();
  points = [{ x: turtle.x, y: turtle.y }];
  draw();
  render();
  saveState();
});
document.getElementById("out").addEventListener("click", function () {
  openRepeat = null;
  render();
});

restoreState();
render();
draw();`;

  return { html, css, js };
}

export function stepSequencerFiles(): ProjectFiles {
  const html = `<main class="seq">
  <h1>Step Sequencer</h1>
  <p class="hint">Put your steps in order, then press Run. Use the ↑ and ↓ buttons to move a step.</p>

  <ul id="steps" class="steps" aria-label="Your steps"></ul>

  <form id="adder" class="adder">
    <input id="new-step" type="text" maxlength="40" placeholder="Add a step, like Brush teeth" aria-label="New step" />
    <button type="submit">Add</button>
  </form>

  <div class="bar">
    <button type="button" id="run" class="go">Run</button>
    <label class="loop"><input type="checkbox" id="loop" /> Loop</label>
  </div>
  <p id="status" class="status" aria-live="polite">Ready when you are.</p>
</main>`;

  const css = `* { box-sizing: border-box; }
body {
  margin: 0;
  padding: 18px;
  font-family: system-ui, sans-serif;
  background: #ecfdf5;
  color: #064e3b;
}
.seq { max-width: 560px; margin: 0 auto; display: flex; flex-direction: column; gap: 14px; }
h1 { margin: 0; font-size: clamp(22px, 5vw, 30px); }
.hint { margin: 0; color: #047857; }
.steps { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.steps li {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 14px;
  background: #fff;
  border: 2px solid #a7f3d0;
  font-weight: 700;
  font-size: 17px;
  transition: background 120ms ease, transform 120ms ease;
}
.steps li.active { background: #fef08a; border-color: #ca8a04; transform: scale(1.02); }
.steps li .num { width: 26px; height: 26px; border-radius: 50%; background: #047857; color: #fff; display: grid; place-items: center; font-size: 13px; }
.steps li .move { margin-left: auto; display: flex; gap: 4px; }
.steps li button { border: 0; background: #d1fae5; border-radius: 8px; width: 34px; height: 34px; font-size: 15px; cursor: pointer; }
.adder { display: flex; gap: 8px; }
.adder input { flex: 1; min-height: 44px; padding: 8px 12px; font-size: 16px; border: 2px solid #a7f3d0; border-radius: 12px; }
.adder button, .bar button { min-height: 44px; padding: 8px 16px; font-size: 16px; font-weight: 800; border-radius: 12px; border: 2px solid #047857; background: #fff; color: #064e3b; cursor: pointer; }
.bar { display: flex; align-items: center; gap: 14px; }
.bar button.go { background: #059669; border-color: #059669; color: #fff; }
.loop { display: flex; align-items: center; gap: 6px; font-weight: 700; }
.status { margin: 0; min-height: 24px; font-weight: 700; color: #065f46; }
@media (prefers-reduced-motion: reduce) { .steps li { transition: none; } .steps li.active { transform: none; } }`;

  const js = `var steps = [
  { label: "Wake up", icon: "🌞" },
  { label: "Brush teeth", icon: "🪥" },
  { label: "Eat breakfast", icon: "🥣" },
  { label: "Pack your bag", icon: "🎒" }
];
var timer = null;
var at = 0;
var KID = window.KIDLAB || {};

function saveState() {
  if (typeof KID.saveState !== "function") return;
  KID.saveState({ steps: steps, loop: document.getElementById("loop").checked });
}

function cleanSteps(list) {
  var out = [];
  if (!Array.isArray(list)) return out;
  for (var i = 0; i < list.length && out.length < 50; i++) {
    var item = list[i];
    if (!item || typeof item !== "object") continue;
    var label = typeof item.label === "string" ? item.label.slice(0, 60).trim() : "";
    if (!label) continue;
    out.push({ label: label, icon: typeof item.icon === "string" ? item.icon.slice(0, 8) : "✨" });
  }
  return out;
}

function restoreState() {
  var saved = KID.initialState;
  if (!saved || typeof saved !== "object") return;
  if (Array.isArray(saved.steps)) steps = cleanSteps(saved.steps);
  document.getElementById("loop").checked = saved.loop === true;
}

function render(active) {
  var list = document.getElementById("steps");
  list.innerHTML = "";
  for (var i = 0; i < steps.length; i++) {
    var li = document.createElement("li");
    if (i === active) li.className = "active";
    var num = document.createElement("span");
    num.className = "num";
    num.textContent = String(i + 1);
    li.appendChild(num);
    li.appendChild(document.createTextNode((steps[i].icon ? steps[i].icon + " " : "") + steps[i].label));

    var move = document.createElement("span");
    move.className = "move";
    var up = document.createElement("button");
    up.type = "button";
    up.textContent = "↑";
    up.setAttribute("aria-label", "Move " + steps[i].label + " up");
    up.disabled = i === 0;
    (function (index) {
      up.addEventListener("click", function () { swap(index, index - 1); });
    })(i);
    var down = document.createElement("button");
    down.type = "button";
    down.textContent = "↓";
    down.setAttribute("aria-label", "Move " + steps[i].label + " down");
    down.disabled = i === steps.length - 1;
    (function (index) {
      down.addEventListener("click", function () { swap(index, index + 1); });
    })(i);
    var remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "✕";
    remove.setAttribute("aria-label", "Remove " + steps[i].label);
    (function (index) {
      remove.addEventListener("click", function () {
        stop();
        steps.splice(index, 1);
        render(-1);
        saveState();
      });
    })(i);
    move.appendChild(up);
    move.appendChild(down);
    move.appendChild(remove);
    li.appendChild(move);
    list.appendChild(li);
  }
}

function swap(from, to) {
  if (to < 0 || to >= steps.length) return;
  stop();
  var moved = steps.splice(from, 1)[0];
  steps.splice(to, 0, moved);
  render(-1);
  saveState();
}

function stop() {
  if (timer) clearInterval(timer);
  timer = null;
  at = 0;
}

function run() {
  stop();
  if (!steps.length) {
    document.getElementById("status").textContent = "Add a step first.";
    return;
  }
  var loop = document.getElementById("loop").checked;
  at = 0;
  stepOnce(loop);
  timer = setInterval(function () { stepOnce(loop); }, 900);
}

function stepOnce(loop) {
  if (at >= steps.length) {
    if (!loop) {
      stop();
      document.getElementById("status").textContent = "All done! That was your whole sequence.";
      render(-1);
      return;
    }
    at = 0;
  }
  render(at);
  document.getElementById("status").textContent = "Step " + (at + 1) + " of " + steps.length + ": " + steps[at].label;
  at += 1;
}

document.getElementById("adder").addEventListener("submit", function (event) {
  event.preventDefault();
  var input = document.getElementById("new-step");
  var value = input.value.trim();
  if (!value) return;
  // SEAM: add a new step shape here (icon picker, sound, duration).
  steps.push({ label: value, icon: "✨" });
  input.value = "";
  stop();
  render(-1);
  saveState();
});

document.getElementById("run").addEventListener("click", run);
document.getElementById("loop").addEventListener("change", function () {
  stop();
  saveState();
});
document.getElementById("status").addEventListener("click", function () {
  document.getElementById("status").textContent = "Ready when you are.";
});

restoreState();
render(-1);`;

  return { html, css, js };
}

export function rulePlaygroundFiles(): ProjectFiles {
  const html = `<main class="play">
  <h1>Rule Playground</h1>
  <p class="hint">Pick where things are, build a WHEN … THEN … rule, then press Run.</p>

  <section class="rooms" aria-label="Rooms">
    <div class="room" data-room="kitchen"><span class="name">Kitchen</span><span class="here" data-here="kitchen"></span></div>
    <div class="room" data-room="garden"><span class="name">Garden</span><span class="here" data-here="garden"></span></div>
    <div class="room" data-room="hall"><span class="name">Hall</span><span class="here" data-here="hall"></span></div>
  </section>

  <section class="mover" aria-label="Move a thing">
    <p class="label">Move:</p>
    <div id="things" class="chips"></div>
    <p class="label">into:</p>
    <div id="rooms" class="chips"></div>
  </section>

  <section class="rule" aria-label="Your rule">
    <p class="label">WHEN</p>
    <div class="row"><div id="cond-thing-a" class="chips"></div><span>is in</span><div id="cond-room-a" class="chips"></div></div>
    <div class="row"><div id="joiner" class="chips"></div></div>
    <div class="row"><div id="cond-thing-b" class="chips"></div><span>is in</span><div id="cond-room-b" class="chips"></div></div>
    <p class="label">THEN</p>
    <div id="actions" class="chips"></div>
  </section>

  <div class="bar">
    <button type="button" id="run" class="go">Run one tick</button>
    <button type="button" id="reset">Start over</button>
  </div>
  <p id="log" class="log" aria-live="polite">Nothing has happened yet.</p>
</main>`;

  const css = `* { box-sizing: border-box; }
body {
  margin: 0;
  padding: 18px;
  font-family: system-ui, sans-serif;
  background: #fff7ed;
  color: #7c2d12;
}
.play { max-width: 720px; margin: 0 auto; display: flex; flex-direction: column; gap: 14px; }
h1 { margin: 0; font-size: clamp(22px, 5vw, 30px); }
.hint { margin: 0; color: #9a3412; }
.rooms { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.room {
  min-height: 92px;
  padding: 10px;
  border-radius: 16px;
  border: 3px dashed #fdba74;
  background: #ffedd5;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.room .name { font-weight: 800; font-size: 14px; text-transform: uppercase; letter-spacing: 0.04em; }
.room .here { font-size: 22px; line-height: 1.4; word-break: break-word; }
.chips { display: flex; flex-wrap: wrap; gap: 6px; }
.chips button {
  min-height: 40px;
  padding: 6px 12px;
  border-radius: 999px;
  border: 2px solid #fdba74;
  background: #fff;
  color: #7c2d12;
  font-weight: 700;
  font-size: 14px;
  cursor: pointer;
}
.chips button[aria-pressed="true"] { background: #fb923c; border-color: #c2410c; color: #fff; }
.rule { display: flex; flex-direction: column; gap: 8px; padding: 12px; border-radius: 16px; background: #ffedd5; border: 2px solid #fdba74; }
.row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-weight: 700; }
.label { margin: 0; font-size: 12px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: #c2410c; }
.mover { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.bar { display: flex; gap: 10px; }
.bar button { min-height: 46px; padding: 8px 18px; font-size: 16px; font-weight: 800; border-radius: 12px; border: 2px solid #c2410c; background: #fff; color: #7c2d12; cursor: pointer; }
.bar button.go { background: #ea580c; border-color: #ea580c; color: #fff; }
.log { margin: 0; min-height: 26px; font-weight: 700; }`;

  const js = `var things = { cat: "🐱", mouse: "🐭", cheese: "🧀" };
var rooms = ["kitchen", "garden", "hall"];
var where = { cat: "kitchen", mouse: "garden", cheese: "kitchen" };
var state = {
  thingA: "cat", roomA: "garden",
  thingB: "mouse", roomB: "kitchen",
  joiner: "and",
  action: "cat-chases-mouse"
};
var actions = {
  "cat-chases-mouse": "the cat chases the mouse",
  "mouse-finds-cheese": "the mouse finds the cheese",
  "light-on": "the light turns on",
  "light-off": "the light turns off"
};
var pickedThing = "cat";
var KID = window.KIDLAB || {};

function saveState() {
  if (typeof KID.saveState !== "function") return;
  KID.saveState({ where: where, rule: state, picked: pickedThing });
}

function restoreState() {
  var saved = KID.initialState;
  if (!saved || typeof saved !== "object") return;
  var savedWhere = saved.where;
  if (savedWhere && typeof savedWhere === "object") {
    for (var key in things) {
      if (rooms.indexOf(savedWhere[key]) >= 0) where[key] = savedWhere[key];
    }
  }
  var rule = saved.rule;
  if (rule && typeof rule === "object") {
    if (things[rule.thingA]) state.thingA = rule.thingA;
    if (rooms.indexOf(rule.roomA) >= 0) state.roomA = rule.roomA;
    if (things[rule.thingB]) state.thingB = rule.thingB;
    if (rooms.indexOf(rule.roomB) >= 0) state.roomB = rule.roomB;
    if (rule.joiner === "and" || rule.joiner === "or" || rule.joiner === "none") {
      state.joiner = rule.joiner;
    }
    if (actions[rule.action]) state.action = rule.action;
  }
  if (things[saved.picked]) pickedThing = saved.picked;
}

function chips(id, values, current, onPick) {
  var box = document.getElementById(id);
  box.innerHTML = "";
  for (var key in values) {
    var button = document.createElement("button");
    button.type = "button";
    button.textContent = values[key];
    button.setAttribute("aria-pressed", String(current === key));
    (function (value) {
      button.addEventListener("click", function () { onPick(value); });
    })(key);
    box.appendChild(button);
  }
}

function renderRooms() {
  for (var r = 0; r < rooms.length; r++) {
    var target = document.querySelector('[data-here="' + rooms[r] + '"]');
    var here = [];
    for (var key in where) if (where[key] === rooms[r]) here.push(things[key]);
    target.textContent = here.join(" ");
  }
}

function render() {
  renderRooms();
  var thingLabels = {};
  for (var key in things) thingLabels[key] = things[key] + " " + key;
  var roomLabels = {};
  for (var r = 0; r < rooms.length; r++) roomLabels[rooms[r]] = rooms[r];

  chips("things", thingLabels, pickedThing, function (value) {
    pickedThing = value;
    render();
  });
  chips("rooms", roomLabels, null, function (value) {
    where[pickedThing] = value;
    render();
  });
  chips("cond-thing-a", thingLabels, state.thingA, function (value) { state.thingA = value; render(); });
  chips("cond-room-a", roomLabels, state.roomA, function (value) { state.roomA = value; render(); });
  chips("cond-thing-b", thingLabels, state.thingB, function (value) { state.thingB = value; render(); });
  chips("cond-room-b", roomLabels, state.roomB, function (value) { state.roomB = value; render(); });
  chips("joiner", { and: "AND", or: "OR", none: "no second check" }, state.joiner, function (value) {
    state.joiner = value;
    render();
  });
  chips("actions", actions, state.action, function (value) { state.action = value; render(); });
  saveState();
}

function holds(thing, room) { return where[thing] === room; }

function whenHolds() {
  var a = holds(state.thingA, state.roomA);
  if (state.joiner === "none") return a;
  var b = holds(state.thingB, state.roomB);
  return state.joiner === "or" ? a || b : a && b;
}

function run() {
  var log = document.getElementById("log");
  if (!whenHolds()) {
    log.textContent = "WHEN is not true this tick, so nothing happens. Move a thing or change the rule.";
    console.log("rule did not fire");
    return;
  }
  if (state.action === "cat-chases-mouse") {
    where.cat = where.mouse;
  } else if (state.action === "mouse-finds-cheese") {
    where.mouse = where.cheese;
  }
  // SEAM: a new action is one more case here plus one entry in "actions".
  render();
  var line = "WHEN was true, so " + actions[state.action] + ". The cat is in the " + where.cat + ".";
  log.textContent = line;
  console.log(line);
}

document.getElementById("run").addEventListener("click", run);
document.getElementById("reset").addEventListener("click", function () {
  where = { cat: "kitchen", mouse: "garden", cheese: "kitchen" };
  pickedThing = "cat";
  document.getElementById("log").textContent = "Nothing has happened yet.";
  render();
});
document.getElementById("log").addEventListener("click", function () {
  document.getElementById("log").textContent = "Nothing has happened yet.";
});

restoreState();
render();`;

  return { html, css, js };
}

export function pageBuilderFiles(theme: string): ProjectFiles {
  const palettes: Record<string, { bg: string; ink: string; card: string; accent: string }> = {
    sunny: { bg: "#fffbeb", ink: "#78350f", card: "#ffffff", accent: "#f59e0b" },
    night: { bg: "#0f172a", ink: "#e2e8f0", card: "#1e293b", accent: "#38bdf8" },
    meadow: { bg: "#f0fdf4", ink: "#14532d", card: "#ffffff", accent: "#22c55e" },
  };
  const p = palettes[theme] ?? palettes.sunny;

  const html = `<main class="builder">
  <h1>Page Builder</h1>
  <p class="hint">Tap a box to add it to the page. Tap a box on the page to remove it.</p>

  <div class="shelf" id="shelf" role="group" aria-label="Boxes you can add"></div>

  <div class="zones" aria-label="Your page">
    <section class="zone header" data-zone="header" aria-label="Header"><span class="tag">header</span></section>
    <section class="zone main" data-zone="main" aria-label="Main"><span class="tag">main</span></section>
    <section class="zone footer" data-zone="footer" aria-label="Footer"><span class="tag">footer</span></section>
  </div>

  <div class="bar">
    <label class="pick">Add to
      <select id="zone-pick">
        <option value="header">header</option>
        <option value="main" selected>main</option>
        <option value="footer">footer</option>
      </select>
    </label>
    <button type="button" id="clear">Start over</button>
  </div>

  <details class="peek">
    <summary>Peek at the tags</summary>
    <pre id="peek"></pre>
  </details>
</main>`;

  const css = `* { box-sizing: border-box; }
body {
  margin: 0;
  padding: 18px;
  font-family: system-ui, sans-serif;
  background: ${p.bg};
  color: ${p.ink};
}
.builder { max-width: 760px; margin: 0 auto; display: flex; flex-direction: column; gap: 12px; }
h1 { margin: 0; font-size: clamp(22px, 5vw, 30px); }
.hint { margin: 0; opacity: 0.85; }
.shelf { display: flex; flex-wrap: wrap; gap: 8px; }
.shelf button {
  min-height: 44px;
  padding: 8px 14px;
  font-size: 15px;
  font-weight: 800;
  border-radius: 12px;
  border: 2px solid ${p.accent};
  background: ${p.card};
  color: ${p.ink};
  cursor: pointer;
}
.zones { display: flex; flex-direction: column; gap: 10px; }
.zone {
  position: relative;
  min-height: 70px;
  padding: 18px 14px 12px;
  border-radius: 14px;
  border: 3px dashed ${p.accent};
  background: ${p.card};
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.zone .tag {
  position: absolute;
  top: 4px;
  left: 8px;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  opacity: 0.6;
}
.zone .box { cursor: pointer; border-radius: 8px; outline-offset: 3px; }
.zone .box:hover, .zone .box:focus-visible { outline: 3px solid ${p.accent}; }
.zone h2 { margin: 0; font-size: 24px; }
.zone p { margin: 0; }
.zone button { align-self: flex-start; min-height: 40px; padding: 8px 16px; border-radius: 999px; border: 0; background: ${p.accent}; color: #111827; font-weight: 800; cursor: pointer; }
.zone .card { padding: 12px; border-radius: 12px; border: 2px solid ${p.accent}; }
.zone ul { margin: 0; padding-left: 20px; }
.bar { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
.bar select { min-height: 40px; font-size: 15px; border-radius: 10px; border: 2px solid ${p.accent}; background: ${p.card}; color: ${p.ink}; padding: 4px 8px; }
.bar button { min-height: 44px; padding: 8px 16px; border-radius: 12px; border: 2px solid ${p.accent}; background: ${p.card}; color: ${p.ink}; font-weight: 800; cursor: pointer; }
.pick { display: flex; align-items: center; gap: 6px; font-weight: 700; }
.peek summary { cursor: pointer; font-weight: 800; font-size: 14px; }
.peek pre { overflow-x: auto; padding: 10px; border-radius: 10px; background: #111827; color: #e5e7eb; font-size: 12px; }`;

  const js = `var boxes = {
  h2: { label: "Heading", html: "<h2>My Big Title</h2>" },
  p: { label: "Words", html: "<p>Some words about my page.</p>" },
  button: { label: "Button", html: "<button type=\\"button\\">Press me</button>" },
  card: { label: "Card", html: "<div class=\\"card\\"><p>A little card.</p></div>" },
  list: { label: "List", html: "<ul><li>First thing</li><li>Second thing</li><li>Third thing</li></ul>" }
};
var lastId = 0;
var KID = window.KIDLAB || {};

function snapshot() {
  var page = {};
  var zones = document.querySelectorAll(".zone");
  for (var z = 0; z < zones.length; z++) {
    var name = zones[z].getAttribute("data-zone");
    var kinds = [];
    var found = zones[z].querySelectorAll(".box");
    for (var b = 0; b < found.length; b++) {
      var kind = found[b].getAttribute("data-kind");
      if (kind) kinds.push(kind);
    }
    page[name] = kinds;
  }
  return page;
}

function saveState() {
  if (typeof KID.saveState !== "function") return;
  KID.saveState({ page: snapshot() });
}

function restoreState() {
  var saved = KID.initialState;
  if (!saved || typeof saved !== "object" || !saved.page || typeof saved.page !== "object") return;
  var zones = document.querySelectorAll(".zone");
  for (var z = 0; z < zones.length; z++) {
    var kinds = saved.page[zones[z].getAttribute("data-zone")];
    if (!Array.isArray(kinds)) continue;
    for (var i = 0; i < kinds.length && i < 60; i++) {
      if (boxes[kinds[i]]) zones[z].appendChild(makeBox(kinds[i]));
    }
  }
}

function shelf() {
  var bar = document.getElementById("shelf");
  bar.innerHTML = "";
  for (var kind in boxes) {
    var button = document.createElement("button");
    button.type = "button";
    button.textContent = "+ " + boxes[kind].label;
    (function (value) {
      button.addEventListener("click", function () { addBox(value); });
    })(kind);
    bar.appendChild(button);
  }
}

function addBox(kind) {
  // SEAM: a new element type is one more entry in "boxes".
  var zoneName = document.getElementById("zone-pick").value;
  var zone = document.querySelector('[data-zone="' + zoneName + '"]');
  zone.appendChild(makeBox(kind));
  peek();
  console.log("Added a " + boxes[kind].label + " to " + zoneName);
}

function makeBox(kind) {
  lastId += 1;
  var holder = document.createElement("div");
  holder.className = "box";
  holder.setAttribute("data-box", String(lastId));
  holder.setAttribute("data-kind", kind);
  holder.setAttribute("tabindex", "0");
  holder.setAttribute("role", "button");
  holder.setAttribute("aria-label", "Remove this " + boxes[kind].label.toLowerCase());
  holder.innerHTML = boxes[kind].html;
  holder.addEventListener("click", function () { holder.remove(); peek(); });
  holder.addEventListener("keydown", function (event) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      holder.remove();
      peek();
    }
  });
  return holder;
}

function peek() {
  var lines = [];
  var zones = document.querySelectorAll(".zone");
  for (var z = 0; z < zones.length; z++) {
    var name = zones[z].getAttribute("data-zone");
    var found = zones[z].querySelectorAll(".box");
    if (!found.length) continue;
    lines.push("<" + name + ">");
    for (var b = 0; b < found.length; b++) {
      lines.push("  " + found[b].innerHTML.replace(/\\n\\s*/g, " ").trim());
    }
    lines.push("</" + name + ">");
  }
  document.getElementById("peek").textContent = lines.length ? lines.join("\\n") : "Your page is empty. Add a box!";
  saveState();
}

document.getElementById("clear").addEventListener("click", function () {
  var found = document.querySelectorAll(".zone .box");
  for (var i = 0; i < found.length; i++) found[i].remove();
  peek();
});

shelf();
restoreState();
peek();`;

  return { html, css, js };
}
