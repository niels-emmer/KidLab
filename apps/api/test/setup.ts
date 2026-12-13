// Test bootstrap. Runs before any test module (via `--import`), so `env.ts`
// reads a throwaway DATA_DIR and the demo accounts exist for route tests.
import { mkdtempSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.NODE_ENV = process.env.NODE_ENV ?? 'test';
process.env.SEED_DEMO_PROFILES = process.env.SEED_DEMO_PROFILES ?? 'true';
process.env.DATA_DIR = process.env.DATA_DIR ?? mkdtempSync(path.join(os.tmpdir(), 'kidlab-road-test-'));
