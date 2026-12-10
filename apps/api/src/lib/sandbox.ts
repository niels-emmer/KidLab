import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { sandboxMaxMemoryMb, sandboxTimeoutMs } from './runtime';

export type RunLanguage = 'javascript' | 'python';

export interface RunResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  durationMs: number;
  timedOut: boolean;
}

const MAX_OUTPUT = 200_000;

const JS_HARNESS = `'use strict';
const fs = require('fs');
const path = require('path');

// --- Best-effort network / escape denials (documented as best-effort) ---
try { globalThis.fetch = undefined; } catch (e) {}
try { globalThis.WebSocket = undefined; } catch (e) {}
try { globalThis.XMLHttpRequest = undefined; } catch (e) {}
try {
  if (process.getBuiltinModule) {
    Object.defineProperty(process, 'getBuiltinModule', {
      value: function () { throw new Error('blocked in sandbox'); },
      configurable: false,
      writable: false,
    });
  }
} catch (e) {}

const src = fs.readFileSync(path.join(__dirname, 'user.js'), 'utf8');
function fmt(v) {
  if (typeof v === 'string') return v;
  try { return JSON.stringify(v); } catch (e) { return String(v); }
}
function out(s) { fs.writeSync(1, s + '\\n'); }
function err(s) { fs.writeSync(2, s + '\\n'); }

console.log = function () { out(Array.prototype.map.call(arguments, fmt).join(' ')); };
console.info = console.log;
console.warn = function () { err(Array.prototype.map.call(arguments, fmt).join(' ')); };
console.error = console.warn;

const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;

(async function () {
  try {
    const fn = new AsyncFunction(src);
    await fn();
  } catch (e) {
    if (e && e.stack) err('Uncaught ' + e.stack);
    else err('Uncaught ' + String(e));
    process.exitCode = 1;
  }
})();
`;

const PY_PRELUDE = `import sys, builtins

# Read user code BEFORE locking down the builtins.
with builtins.open('user.py', 'r', encoding='utf-8') as _f:
    _user_code = _f.read()

_BLOCKED = {
    'os','posix','nt','socket','_socket','subprocess','requests','urllib','http',
    'ftplib','telnetlib','ctypes','multiprocessing','importlib','shutil',
    'pathlib','glob','tempfile','pty','signal','io','_io','asyncio','ssl',
}

_real_import = builtins.__import__
def _guarded_import(name, *args, **kwargs):
    root = name.split('.')[0]
    if root in _BLOCKED:
        raise ImportError('blocked module: ' + name)
    return _real_import(name, *args, **kwargs)
builtins.__import__ = _guarded_import

def _no_open(*a, **k):
    raise PermissionError('open() is disabled in the KidLab sandbox')
builtins.open = _no_open

# Drop any dangerous modules Python may have preloaded.
for _name in list(sys.modules):
    if _name.split('.')[0] in _BLOCKED:
        try:
            del sys.modules[_name]
        except Exception:
            pass

# Optional best-effort address-space cap.
try:
    import resource
    resource.setrlimit(resource.RLIMIT_AS, (128 * 1024 * 1024, 128 * 1024 * 1024))
except Exception:
    pass

try:
    code = compile(_user_code, 'user.py', 'exec')
    exec(code, {'__name__': '__main__', '__builtins__': builtins})
except SystemExit:
    pass
except BaseException:
    import traceback
    traceback.print_exc()
    sys.exit(1)
`;

function truncate(s: string): string {
  if (s.length <= MAX_OUTPUT) return s;
  return s.slice(0, MAX_OUTPUT) + '\n[output truncated]';
}

export async function runCode(
  language: RunLanguage,
  code: string,
  stdin?: string,
): Promise<RunResult> {
  const started = Date.now();
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kidlab-run-'));
  const timeoutMs = sandboxTimeoutMs();

  let cmd: string;
  let args: string[];

  try {
    if (language === 'javascript') {
      await fs.writeFile(path.join(dir, 'harness.js'), JS_HARNESS, 'utf8');
      await fs.writeFile(path.join(dir, 'user.js'), code ?? '', 'utf8');
      cmd = process.execPath;
      args = [`--max-old-space-size=${sandboxMaxMemoryMb()}`, path.join(dir, 'harness.js')];
    } else if (language === 'python') {
      await fs.writeFile(path.join(dir, 'runner.py'), PY_PRELUDE, 'utf8');
      await fs.writeFile(path.join(dir, 'user.py'), code ?? '', 'utf8');
      cmd = 'python3';
      args = [path.join(dir, 'runner.py')];
    } else {
      throw new Error(`Unsupported language: ${String(language)}`);
    }

    return await new Promise<RunResult>((resolve) => {
      let stdout = '';
      let stderr = '';
      let timedOut = false;

      const child = spawn(cmd, args, {
        cwd: dir,
        env: {},
        stdio: ['pipe', 'pipe', 'pipe'],
      });

      child.stdout.on('data', (chunk: Buffer) => {
        if (stdout.length < MAX_OUTPUT * 2) stdout += chunk.toString('utf8');
      });
      child.stderr.on('data', (chunk: Buffer) => {
        if (stderr.length < MAX_OUTPUT * 2) stderr += chunk.toString('utf8');
      });

      const timer = setTimeout(() => {
        timedOut = true;
        try {
          child.kill('SIGKILL');
        } catch {
          /* ignore */
        }
      }, timeoutMs);

      if (stdin && stdin.length > 0) {
        child.stdin.write(stdin);
      }
      child.stdin.end();

      child.on('error', (err) => {
        clearTimeout(timer);
        resolve({
          stdout: truncate(stdout),
          stderr: truncate(stderr + '\n' + (err instanceof Error ? err.message : String(err))),
          exitCode: 1,
          durationMs: Date.now() - started,
          timedOut,
        });
      });

      child.on('close', (code: number | null, signal: NodeJS.Signals | null) => {
        clearTimeout(timer);
        const exitCode = timedOut ? 124 : signal ? 1 : code ?? 0;
        resolve({
          stdout: truncate(stdout),
          stderr: truncate(stderr),
          exitCode,
          durationMs: Date.now() - started,
          timedOut,
        });
      });
    });
  } finally {
    await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
