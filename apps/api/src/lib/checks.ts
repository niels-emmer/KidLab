import vm from 'node:vm';
import type { CheckSeed, StarterFiles } from '../data/curriculum';

export interface CheckResult {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

function pick(files: StarterFiles, which: CheckSeed['file']): string {
  switch (which) {
    case 'html':
      return files.html ?? '';
    case 'css':
      return files.css ?? '';
    case 'js':
      return files.js ?? '';
    default:
      return [files.html ?? '', files.css ?? '', files.js ?? ''].join('\n');
  }
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Evaluate a small assertion against the files in an isolated VM context. */
function runJsEval(code: string, files: StarterFiles): { ok: boolean; error?: string } {
  try {
    const context = vm.createContext({
      html: files.html ?? '',
      css: files.css ?? '',
      js: files.js ?? '',
      files: {
        html: files.html ?? '',
        css: files.css ?? '',
        js: files.js ?? '',
      },
      console: { log() {}, error() {}, warn() {} },
    });
    const result = (() => {
      const wrapped = '(function () {\n' + code + '\n})()';
      try {
        return vm.runInContext(wrapped, context, { timeout: 500 });
      } catch {
        // Fall back for expression-style check bodies (no explicit return).
        return vm.runInContext(code, context, { timeout: 500 });
      }
    })();
    return { ok: Boolean(result) };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

function custom(check: CheckSeed, files: StarterFiles): { ok: boolean; detail?: string } {
  const js = files.js ?? '';
  switch (check.checker) {
    case 'defines-function': {
      const name = escapeRegExp(check.value ?? '');
      if (!name) return { ok: false, detail: 'No function name configured.' };
      const re = new RegExp(
        `(function\\s+${name}\\s*\\()|((const|let|var)\\s+${name}\\s*=)|(\\b${name}\\s*=)`,
      );
      return { ok: re.test(js) };
    }
    case 'html-has-element': {
      const v = check.value ?? '';
      const html = files.html ?? '';
      if (v.startsWith('#')) {
        return { ok: new RegExp(`id\\s*=\\s*["']${escapeRegExp(v.slice(1))}["']`).test(html) };
      }
      if (v.startsWith('.')) {
        return { ok: new RegExp(`class\\s*=\\s*["'][^"']*\\b${escapeRegExp(v.slice(1))}\\b`).test(html) };
      }
      return { ok: new RegExp(`<${escapeRegExp(v)}\\b`).test(html) };
    }
    case 'all-files-present': {
      const ok = Boolean(files.html?.trim() && files.css?.trim() && files.js?.trim());
      return { ok, detail: ok ? undefined : 'Every file (html/css/js) needs content.' };
    }
    default:
      return { ok: false, detail: `Unknown checker: ${String(check.checker)}` };
  }
}

export function runChecks(files: StarterFiles, checks: CheckSeed[]): CheckResult[] {
  return checks.map((check): CheckResult => {
    const target = pick(files, check.file);
    try {
      switch (check.type) {
        case 'includes': {
          const value = check.value ?? '';
          const passed = target.includes(value);
          return {
            id: check.id,
            label: check.label,
            passed,
            detail: passed ? 'Found it.' : check.hint ?? `Expected to find: ${value}`,
          };
        }
        case 'notIncludes': {
          const value = check.value ?? '';
          const passed = !target.includes(value);
          return {
            id: check.id,
            label: check.label,
            passed,
            detail: passed ? 'Removed as required.' : check.hint ?? `Remove this: ${value}`,
          };
        }
        case 'regex': {
          const re = new RegExp(check.pattern ?? '', check.flags ?? '');
          const passed = re.test(target);
          return {
            id: check.id,
            label: check.label,
            passed,
            detail: passed ? 'Pattern matched.' : check.hint ?? 'The pattern was not found.',
          };
        }
        case 'jsEval': {
          const { ok, error } = runJsEval(check.code ?? 'return false;', files);
          return {
            id: check.id,
            label: check.label,
            passed: ok,
            detail: ok ? 'Assertion passed.' : error ?? check.hint ?? 'Assertion failed.',
          };
        }
        case 'custom': {
          const { ok, detail } = custom(check, files);
          return {
            id: check.id,
            label: check.label,
            passed: ok,
            detail: ok ? 'OK.' : detail ?? check.hint ?? 'Check failed.',
          };
        }
        default: {
          return {
            id: check.id,
            label: check.label,
            passed: false,
            detail: `Unsupported check type: ${String(check.type)}`,
          };
        }
      }
    } catch (err) {
      return {
        id: check.id,
        label: check.label,
        passed: false,
        detail: err instanceof Error ? err.message : String(err),
      };
    }
  });
}
