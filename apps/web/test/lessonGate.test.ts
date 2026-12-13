// Node's built-in test runner with type stripping, so the web app needs no new
// test dependency (see `npm --prefix apps/web run test`).
//
// These are the KidLab 2.1 lesson-clarity rules a parent reported by hand:
//   - the gate section is visible for an understood-but-not-mastered lesson
//     (a 1.6 lesson opened long ago is grandfathered as understood);
//   - the old "Watch it happen" box and its "I understand…" CTA are gone;
//   - the exercises are revealed by understanding, and stay revealed.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  LESSON_COMPLETE_HEADING,
  LESSON_GATE_HEADING,
  LESSON_GATE_RESUME,
  LESSON_GATE_START,
  exercisesVisible,
  lessonGateAction,
} from '../src/lib/lessonGate.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const srcRoot = path.resolve(here, '../src');

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (/\.tsx?$/.test(entry.name)) out.push(full);
  }
  return out;
}

test('gate copy is the exact parent-approved wording', () => {
  assert.equal(LESSON_GATE_HEADING, 'Understand the lesson?');
  assert.equal(LESSON_GATE_START, "Let's do some exercises");
  assert.equal(LESSON_GATE_RESUME, 'Go to my exercises');
  assert.equal(LESSON_COMPLETE_HEADING, 'Lesson complete');
});

test('the gate is visible for an understood but not mastered lesson', () => {
  assert.equal(
    lessonGateAction({ locked: false, understood: true, mastered: false }),
    'resume',
    'a grandfathered understood lesson must still show the gate',
  );
  assert.equal(lessonGateAction({ locked: false, understood: false, mastered: false }), 'understand');
  assert.equal(lessonGateAction({ locked: false, understood: true, mastered: true }), 'complete');
  assert.equal(lessonGateAction({ locked: true, understood: true, mastered: false }), 'hidden');
});

test('exercises reveal only after the lesson is understood', () => {
  assert.equal(exercisesVisible({ locked: false, understood: false }), false);
  assert.equal(exercisesVisible({ locked: false, understood: true }), true);
  assert.equal(exercisesVisible({ locked: true, understood: true }), false);
});

test('the old gate copy and the Watch it happen box are gone from the app', () => {
  for (const file of walk(srcRoot)) {
    const text = fs.readFileSync(file, 'utf8');
    assert.ok(!text.includes('Watch it happen'), `${file} still mentions "Watch it happen"`);
    assert.ok(!text.includes('I understand'), `${file} still contains "I understand"`);
  }
});

test('the lesson page wires the gate, the concept table and the exercise jump', () => {
  const page = fs.readFileSync(path.join(srcRoot, 'pages/LessonDetail.tsx'), 'utf8');
  assert.ok(page.includes('LESSON_GATE_HEADING'), 'gate heading is rendered');
  assert.ok(page.includes('LESSON_GATE_START'), 'start button is rendered');
  assert.ok(page.includes('LESSON_GATE_RESUME'), 'resume button is rendered');
  assert.ok(page.includes('goToExercises'), 'resume jumps to the exercise list');
  assert.ok(page.includes('ref={exercisesRef}'), 'exercise list is focusable/scrollable');
  assert.ok(page.includes('lesson.concept'), 'concept block is rendered');
  assert.ok(page.includes('scope="col"'), 'concept table has scoped headers');
  assert.ok(page.includes('overflow-x-auto'), 'concept table scrolls inside its own box');
});
