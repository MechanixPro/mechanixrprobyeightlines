import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const T = require('../assets/js/garage-training.js');
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
test('the quiz passes with five of six right and not with four', () => {
  const all = T.QUIZ.map((q) => q.ok);
  assert.equal(T.score(all).pass, true); assert.equal(T.score(all.map((a, i) => (i < 1 ? a + 1 : a))).pass, true);
  assert.equal(T.score(all.map((a, i) => (i < 2 ? (a + 1) % 3 : a))).pass, false);
});
test('the estimate lesson needs a Genuine or Equivalent part line and a labour line', () => {
  const ok = [{ kind: 'parts', name: 'Pads', amount: '800', part_type: 'genuine' }, { kind: 'labour', name: 'Fitting', amount: '200' }];
  assert.equal(T.estimateOk(ok), true);
  assert.equal(T.estimateOk([{ ...ok[0], part_type: '' }, ok[1]]), false);
  assert.equal(T.estimateOk([ok[0]]), false); assert.equal(T.estimateOk([ok[0], { kind: 'labour', name: '', amount: '5' }]), false);
});
test('every lesson has a task and one correct tap; nothing real is in it; no network, innerHTML or inline style', () => {
  for (const L of T.LESSONS) { assert.ok(L.task && L.say && L.why, L.id); if (L.kind === 'tap') assert.equal(L.screen.buttons.filter((b) => b.ok).length, 1, L.id); }
  const js = read('assets/js/garage-training.js');
  assert.ok(!/innerHTML|fetch\(|XMLHttpRequest|\.style\b|setAttribute\('style'|\b[6-9]\d{9}\b|@[a-z]+\.[a-z]/.test(js));
  assert.match(read('garage/training/index.html'), /garage-training\.js/); assert.match(read('assets/js/garage.js'), /\/garage\/training\//);
});
