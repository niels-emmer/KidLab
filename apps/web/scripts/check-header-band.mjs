// Browser regression check for the signed-in shell header (Road 2.0 review).
//
// It boots the built API (which serves apps/web/dist), logs in as the demo
// learner, and measures the header in headless Chrome at the widths that broke:
// 768 / 900 / 1024 / 1060 / 1280 px. The fifth "Pick a lesson" link must stay
// hidden until the header has room (>=1060 px); at 900/1024/1280 there must be
// no horizontal overflow. 768 px is the pre-existing four-item overflow, so the
// check only guards that it does not get wider (the old 1050 px failure).
//
// Usage (after `npm --prefix apps/api run build` and `npm --prefix apps/web run build`):
//   npm --prefix apps/web run check:header
// Requires a Chrome/Chromium binary (CHROME_BIN, or the usual macOS/Linux names).

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const apiEntry = path.join(root, 'apps/api/dist/index.js');
const webDist = path.join(root, 'apps/web/dist/index.html');
if (!fs.existsSync(apiEntry) || !fs.existsSync(webDist)) {
  console.error('Build first: npm --prefix apps/api run build && npm --prefix apps/web run build');
  process.exit(1);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

async function waitFor(url, attempts = 60) {
  for (let i = 0; i < attempts; i += 1) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      /* not up yet */
    }
    await sleep(250);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function launchChrome(debugPort, userData) {
  const candidates = [
    process.env.CHROME_BIN,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    'google-chrome',
    'google-chrome-stable',
    'chromium',
    'chromium-browser',
  ].filter(Boolean);
  const args = [
    '--headless=new',
    `--remote-debugging-port=${debugPort}`,
    `--user-data-dir=${userData}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    'about:blank',
  ];
  for (const bin of candidates) {
    if (bin.includes('/') && !fs.existsSync(bin)) continue;
    const child = spawn(bin, args, { stdio: 'ignore' });
    const started = await new Promise((resolve) => {
      const timer = setTimeout(() => resolve(true), 250);
      child.once('error', () => {
        clearTimeout(timer);
        resolve(false);
      });
    });
    if (started) return child;
    try {
      child.kill('SIGKILL');
    } catch {
      /* ignore */
    }
  }
  throw new Error('No Chrome/Chromium found; set CHROME_BIN');
}

function cdp(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let nextId = 0;
  const pending = new Map();
  const ready = new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  ws.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      pending.get(message.id)(message);
      pending.delete(message.id);
    }
  };
  return {
    ready,
    send(method, params = {}) {
      nextId += 1;
      ws.send(JSON.stringify({ id: nextId, method, params }));
      return new Promise((resolve) => pending.set(nextId, resolve));
    },
    close() {
      ws.close();
    },
  };
}

async function main() {
  const port = await freePort();
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kidlab-header-'));
  const appUrl = `http://localhost:${port}`;
  const server = spawn(process.execPath, [apiEntry], {
    env: {
      ...process.env,
      DATA_DIR: dataDir,
      PORT: String(port),
      NODE_ENV: 'production',
      SEED_DEMO_PROFILES: 'true',
    },
    stdio: 'ignore',
  });
  let chrome = null;
  let client = null;
  try {
    await waitFor(`${appUrl}/api/health`);

    const login = await fetch(`${appUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'sam', password: 'demo1234' }),
    });
    const rawCookie = login.headers.get('set-cookie') ?? '';
    const match = rawCookie.match(/kidlab_session=([^;]+)/);
    if (!match) throw new Error(`login did not set a session cookie (${login.status})`);

    const debugPort = await freePort();
    const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'kidlab-header-chrome-'));
    chrome = await launchChrome(debugPort, userData);
    let version;
    for (let i = 0; i < 60; i += 1) {
      try {
        version = await (await fetch(`http://127.0.0.1:${debugPort}/json/version`)).json();
        if (version.webSocketDebuggerUrl) break;
      } catch {
        /* not up yet */
      }
      await sleep(250);
    }
    if (!version?.webSocketDebuggerUrl) throw new Error('Chrome did not expose CDP');

    const target = await (
      await fetch(`http://127.0.0.1:${debugPort}/json/new?about:blank`, { method: 'PUT' })
    ).json();
    client = cdp(target.webSocketDebuggerUrl);
    await client.ready;
    await client.send('Network.enable');
    await client.send('Page.enable');
    await client.send('Network.setCookie', {
      name: 'kidlab_session',
      value: decodeURIComponent(match[1]),
      url: appUrl,
      path: '/',
      httpOnly: true,
    });

    const widths = [768, 900, 1024, 1060, 1280];
    const rows = [];
    const failures = [];
    for (const width of widths) {
      await client.send('Emulation.setDeviceMetricsOverride', {
        width,
        height: 900,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await client.send('Page.navigate', { url: `${appUrl}/road` });
      await sleep(1200);
      const evaluated = await client.send('Runtime.evaluate', {
        expression: `(() => {
          const extra = [...document.querySelectorAll('header a')].find((a) => a.textContent.includes('Pick a lesson'));
          const profile = document.querySelector('header button[aria-haspopup="dialog"]');
          const profileRect = profile ? profile.getBoundingClientRect() : null;
          return JSON.stringify({
            innerWidth: window.innerWidth,
            docScroll: document.documentElement.scrollWidth,
            extraVisible: extra ? getComputedStyle(extra).display !== 'none' : null,
            profileRight: profileRect ? Math.round(profileRect.right) : null,
            profileLeft: profileRect ? Math.round(profileRect.left) : null,
          });
        })()`,
        returnByValue: true,
      });
      const row = { width, ...JSON.parse(evaluated.result.result.value) };
      rows.push(row);

      if (row.docScroll !== row.innerWidth) {
        if (width !== 768) failures.push(`${width}px: scrollWidth ${row.docScroll} !== innerWidth ${width}`);
      }
      if (width === 768) {
        if (row.extraVisible) failures.push('768px: the fifth header link is visible');
        if (row.docScroll >= 950) {
          failures.push(`768px: document widened to ${row.docScroll} (the fifth link re-broke it)`);
        }
      }
      if (width >= 900) {
        if (row.profileRight === null || row.profileRight > row.innerWidth + 1 || row.profileLeft < -1) {
          failures.push(`${width}px: the account control is off-screen`);
        }
      }
      if (width === 1060 && !row.extraVisible) {
        failures.push('1060px: the fifth header link should be visible');
      }
    }

    console.log('Header band check (signed-in demo learner)');
    console.log('-----------------------------------------');
    for (const row of rows) {
      console.log(
        `${String(row.width).padEnd(5)} scrollWidth=${String(row.docScroll).padEnd(5)} innerWidth=${String(row.innerWidth).padEnd(5)} extra=${row.extraVisible} profile=${row.profileLeft}-${row.profileRight}`,
      );
    }
    console.log('-----------------------------------------');
    if (failures.length > 0) {
      for (const failure of failures) console.log(`FAIL ${failure}`);
      process.exitCode = 1;
    } else {
      console.log('OK   no new horizontal overflow at 900/1024/1280; fifth link hidden below 1060');
    }
  } finally {
    try {
      client?.close();
    } catch {
      /* ignore */
    }
    try {
      chrome?.kill('SIGKILL');
    } catch {
      /* ignore */
    }
    try {
      server.kill('SIGTERM');
    } catch {
      /* ignore */
    }
    await sleep(200);
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
