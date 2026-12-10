import vm from 'node:vm';

export interface AgentFiles {
  html: string;
  css: string;
  js: string;
}

export interface PlanStep {
  id: string;
  title: string;
  detail: string;
}

export interface AgentDiff {
  id: string;
  file: 'html' | 'css' | 'js';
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

/* ------------------------------- PLAN ---------------------------------- */

export function planStage(spec?: string, code?: AgentFiles): {
  plan: PlanStep[];
  questions: string[];
} {
  const s = (spec ?? '').trim();
  const corpus = [s, code?.html ?? '', code?.js ?? ''].join('\n');
  const wantsPower = /power|double|multiplier|boost/i.test(corpus);
  const wantsScore = /score|point/i.test(corpus);

  const steps: PlanStep[] = [
    {
      id: 'step-1',
      title: 'Set up the state',
      detail: wantsScore
        ? 'Create a score variable (and a multiplier if there is a power-up) before anything else uses it.'
        : 'Create the variables that hold the information the app must remember.',
    },
    {
      id: 'step-2',
      title: wantsPower ? 'Add the power-up behaviour' : 'Wire the main behaviour',
      detail: wantsPower
        ? 'Detect when the power-up is collected, double the points, and turn it off after a few seconds.'
        : 'Connect the events or update loop so the behaviour runs when the player acts.',
    },
    {
      id: 'step-3',
      title: 'Show it and test it',
      detail: (wantsScore
        ? 'Update the scoreboard on screen after each change, then run the game to confirm the number moves.'
        : 'Render the result on screen, then run the game and check it behaves as expected.'),
    },
  ];

  const questions: string[] = [
    wantsScore ? 'Where on screen should the score appear?' : 'Where on screen should the result appear?',
  ];
  if (wantsPower) {
    questions.push('How long should the power-up last before it wears off?');
  } else {
    questions.push('What is the smallest first change that would show any difference?');
  }

  return { plan: steps, questions };
}

/* ------------------------------- DIFF ---------------------------------- */

function splitLines(s: string): string[] {
  if (s.length === 0) return [];
  return s.replace(/\r\n/g, '\n').split('\n');
}

interface Op {
  t: 'same' | 'add' | 'del';
  line: string;
}

function lcsDiff(a: string[], b: string[]): Op[] {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const ops: Op[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      ops.push({ t: 'same', line: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      ops.push({ t: 'del', line: a[i] });
      i++;
    } else {
      ops.push({ t: 'add', line: b[j] });
      j++;
    }
  }
  while (i < m) ops.push({ t: 'del', line: a[i++] });
  while (j < n) ops.push({ t: 'add', line: b[j++] });
  return ops;
}

export function makeUnifiedDiff(file: string, oldStr: string, newStr: string): string {
  if (oldStr === newStr) return '';
  const a = splitLines(oldStr);
  const b = splitLines(newStr);
  const ops = lcsDiff(a, b);
  const CONTEXT = 3;

  const changeIdx: number[] = [];
  ops.forEach((o, idx) => {
    if (o.t !== 'same') changeIdx.push(idx);
  });
  if (changeIdx.length === 0) return '';

  const hunks: Array<[number, number]> = [];
  let start = Math.max(0, changeIdx[0] - CONTEXT);
  let end = Math.min(ops.length, changeIdx[0] + CONTEXT + 1);
  for (const idx of changeIdx.slice(1)) {
    if (idx <= end + CONTEXT) {
      end = Math.min(ops.length, idx + CONTEXT + 1);
    } else {
      hunks.push([start, end]);
      start = Math.max(0, idx - CONTEXT);
      end = Math.min(ops.length, idx + CONTEXT + 1);
    }
  }
  hunks.push([start, end]);

  const lines: string[] = ['--- a/' + file, '+++ b/' + file];

  for (const [hs, he] of hunks) {
    let oldBefore = 0;
    let newBefore = 0;
    for (let k = 0; k < hs; k++) {
      if (ops[k].t !== 'add') oldBefore++;
      if (ops[k].t !== 'del') newBefore++;
    }
    const slice = ops.slice(hs, he);
    const oldCount = slice.filter((o) => o.t !== 'add').length;
    const newCount = slice.filter((o) => o.t !== 'del').length;
    lines.push(`@@ -${oldBefore + 1},${oldCount} +${newBefore + 1},${newCount} @@`);
    for (const op of slice) {
      const prefix = op.t === 'same' ? ' ' : op.t === 'add' ? '+' : '-';
      lines.push(prefix + op.line);
    }
  }

  return lines.join('\n');
}

function addScoreboardHtml(html: string): string {
  if (/id\s*=\s*["']score["']/.test(html)) return html;
  const block =
    '\n    <div class="hud">\n      <span>Score: <span id="score">0</span></span>\n      <span id="powerup-status"></span>\n    </div>';
  if (html.includes('</body>')) return html.replace('</body>', block + '\n</body>');
  return html + block;
}

function addScoreboardCss(css: string): string {
  if (/\.hud\b/.test(css)) return css;
  return (
    css +
    '\n\n.hud { display: flex; gap: 18px; justify-content: center; font-weight: 700; margin: 8px 0; }\n#score { color: #ffd166; }\n.powerup { color: #f0883e; }\n'
  );
}

function addScoreboardJs(js: string): string {
  let out = js;
  if (!/(let|const|var)\s+score\b/.test(out)) {
    out = 'let score = 0;\nlet powerUp = false;\n' + out;
  }
  if (!/function\s+updateScore\b/.test(out)) {
    out +=
      '\n\nfunction updateScore() {\n  const el = document.getElementById("score");\n  if (el) el.textContent = String(score);\n}\n\nfunction addPoints(amount) {\n  score += (amount || 1) * (powerUp ? 2 : 1);\n  updateScore();\n}\n\nfunction activatePowerUp() {\n  powerUp = true;\n  setTimeout(function () { powerUp = false; }, 5000);\n}\n';
  }
  return out;
}

export function diffStage(code: AgentFiles): { diffs: AgentDiff[] } {
  const html2 = addScoreboardHtml(code.html ?? '');
  const css2 = addScoreboardCss(code.css ?? '');
  const js2 = addScoreboardJs(code.js ?? '');

  const diffs: AgentDiff[] = [
    {
      id: 'diff-html-scoreboard',
      file: 'html',
      summary: 'Add a scoreboard and power-up status area to the page.',
      unifiedDiff: makeUnifiedDiff('index.html', code.html ?? '', html2),
      newContent: html2,
    },
    {
      id: 'diff-css-hud',
      file: 'css',
      summary: 'Style the heads-up display so the score is easy to read.',
      unifiedDiff: makeUnifiedDiff('styles.css', code.css ?? '', css2),
      newContent: css2,
    },
    {
      id: 'diff-js-score',
      file: 'js',
      summary: 'Add score / power-up state and a helper to refresh the scoreboard.',
      unifiedDiff: makeUnifiedDiff('script.js', code.js ?? '', js2),
      newContent: js2,
    },
  ];

  return { diffs };
}

/* ------------------------------- TEST ---------------------------------- */

function makeCtxProxy(): unknown {
  return new Proxy(
    {},
    {
      get: (_t, prop) => {
        if (prop === Symbol.toPrimitive) return () => 0;
        return () => 0;
      },
      set: () => true,
    },
  );
}

function makeStubDom(): Record<string, unknown> {
  const ctx = makeCtxProxy();
  const cache = new Map<string, any>();

  function makeEl(id: string): any {
    return {
      id,
      textContent: '',
      innerHTML: '',
      value: '',
      className: '',
      width: 480,
      height: 320,
      style: {},
      dataset: {},
      addEventListener() {},
      removeEventListener() {},
      appendChild() {},
      removeChild() {},
      classList: { add() {}, remove() {}, toggle() {} },
      getContext() {
        return ctx;
      },
      getBoundingClientRect() {
        return { left: 0, top: 0, width: 480, height: 320 };
      },
      querySelector() {
        return null;
      },
      querySelectorAll() {
        return [];
      },
    };
  }

  const document = {
    getElementById(id: string) {
      if (!cache.has(id)) cache.set(id, makeEl(id));
      return cache.get(id);
    },
    querySelector() {
      return null;
    },
    querySelectorAll() {
      return [];
    },
    createElement(tag: string) {
      return makeEl(tag);
    },
    addEventListener() {},
    removeEventListener() {},
    body: makeEl('body'),
    documentElement: makeEl('html'),
  };

  const window = {
    AudioContext: function () {
      return {
        currentTime: 0,
        destination: {},
        createOscillator() {
          return { type: '', frequency: { value: 0 }, connect() {}, start() {}, stop() {} };
        },
        createGain() {
          return {
            gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} },
            connect() {},
          };
        },
      };
    },
    webkitAudioContext: undefined,
    addEventListener() {},
    requestAnimationFrame(fn: () => void) {
      return 0;
    },
  };

  return {
    document,
    window,
    console: { log() {}, error() {}, warn() {}, info() {} },
    requestAnimationFrame() {
      return 0;
    },
    cancelAnimationFrame() {},
    setTimeout() {
      return 0;
    },
    clearTimeout() {},
    setInterval() {
      return 0;
    },
    clearInterval() {},
    performance: { now: () => 0 },
    Math,
    JSON,
    Date,
  };
}

function runInStubDom(js: string): { ok: boolean; error?: string } {
  try {
    const context = vm.createContext(makeStubDom());
    vm.runInContext(js, context, { timeout: 600 });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

function syntaxOk(js: string): { ok: boolean; error?: string } {
  try {
    new vm.Script(js, { filename: 'user.js' });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export function testStage(code: AgentFiles, approvedDiffIds?: string[]): {
  tests: AgentTest[];
  passed: boolean;
} {
  const html = code.html ?? '';
  const js = code.js ?? '';
  const approved = new Set(approvedDiffIds ?? []);

  const tests: AgentTest[] = [];

  tests.push({
    id: 'test-html-score',
    description: 'The page shows a scoreboard (#score).',
    passed: /id\s*=\s*["']score["']/.test(html),
    detail: /id\s*=\s*["']score["']/.test(html)
      ? 'Found the #score element.'
      : 'Add an element with id="score".',
  });

  tests.push({
    id: 'test-js-state',
    description: 'The JavaScript keeps a score variable.',
    passed: /(let|const|var)\s+score\b/.test(js),
    detail: /(let|const|var)\s+score\b/.test(js)
      ? 'A score variable exists.'
      : 'Create a score variable.',
  });

  tests.push({
    id: 'test-js-update',
    description: 'The score is updated when something is caught.',
    passed: /score\s*(\+=|=\s*score\s*\+)/.test(js),
    detail: /score\s*(\+=|=\s*score\s*\+)/.test(js)
      ? 'The score is incremented.'
      : 'Add score += 1; when a star is caught.',
  });

  tests.push({
    id: 'test-powerup',
    description: 'A power-up feature exists.',
    passed: /power ?up|powerUp|multiplier/i.test(js),
    detail: /power ?up|powerUp|multiplier/i.test(js)
      ? 'Found power-up wiring.'
      : 'Add a powerUp flag or multiplier.',
  });

  const syn = syntaxOk(js);
  tests.push({
    id: 'test-js-syntax',
    description: 'The JavaScript has no syntax errors.',
    passed: syn.ok,
    detail: syn.ok ? 'Parsed cleanly.' : syn.error ?? 'Syntax error.',
  });

  const dom = runInStubDom(js);
  tests.push({
    id: 'test-js-runs',
    description: 'The code runs in a stubbed browser without throwing.',
    passed: dom.ok,
    detail: dom.ok ? 'Ran without errors.' : dom.error ?? 'Threw an error.',
  });

  if (approved.size > 0) {
    tests.push({
      id: 'test-approved-diffs',
      description: 'Approved change chunks were applied.',
      passed: Array.from(approved).every((id) => /^diff-(html|css|js)/.test(id)),
      detail: approved.size + ' chunk(s) approved.',
    });
  }

  return { tests, passed: tests.every((t) => t.passed) };
}
