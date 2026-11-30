import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const F = require('../assets/js/job-flow.js');
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const states = (flow) => flow.steps.map((s) => s.label + ':' + s.state).join(' | ');

test('a garage job shows Confirmed and Assigned to you as done, then moves on step by step', () => {
  assert.equal(states(F.garageSteps({ status: 'sent' })), 'Confirmed:done | Assigned to you:done | Vehicle received:current | Work started:todo | Ready:todo | Payment:todo | Returned:todo');
  assert.equal(states(F.garageSteps({ status: 'received' })), 'Confirmed:done | Assigned to you:done | Vehicle received:done | Work started:current | Ready:todo | Payment:todo | Returned:todo');
  assert.equal(states(F.garageSteps({ status: 'in_work' })), 'Confirmed:done | Assigned to you:done | Vehicle received:done | Work started:done | Ready:current | Payment:todo | Returned:todo');
  assert.equal(states(F.garageSteps({ status: 'ready', pay: { paid: false } })), 'Confirmed:done | Assigned to you:done | Vehicle received:done | Work started:done | Ready:done | Payment:current | Returned:todo');
  assert.equal(states(F.garageSteps({ status: 'ready', pay: { paid: true } })), 'Confirmed:done | Assigned to you:done | Vehicle received:done | Work started:done | Ready:done | Payment:done | Returned:current');
  assert.equal(states(F.garageSteps({ status: 'returned' })), 'Confirmed:done | Assigned to you:done | Vehicle received:done | Work started:done | Ready:done | Payment:done | Returned:done');
});

test('a cancelled garage job shows the whole list as closed', () => {
  const f = F.garageSteps({ status: 'in_work', customer_cancelled: true });
  assert.ok(f.closed); assert.ok(f.steps.every((s) => s.state === 'todo')); assert.match(F.html(f), /class="track-steps job-flow closed"/);
});

test('a technician visit goes Confirmed, Assigned to you, On the way, Arrived, Work started, Ready, Done', () => {
  const head = 'Confirmed:done | Assigned to you:done | ';
  assert.equal(states(F.visitSteps({ stage: '' })), head + 'On the way:current | Arrived:todo | Work started:todo | Ready:todo | Done:todo');
  assert.equal(states(F.visitSteps({ stage: 'on_the_way' })), head + 'On the way:done | Arrived:current | Work started:todo | Ready:todo | Done:todo');
  assert.equal(states(F.visitSteps({ stage: 'arrived' })), head + 'On the way:done | Arrived:done | Work started:current | Ready:todo | Done:todo');
  assert.equal(states(F.visitSteps({ stage: 'repair_doorstep' })), head + 'On the way:done | Arrived:done | Work started:done | Ready:current | Done:todo');
  assert.equal(states(F.visitSteps({ stage: 'ready' })), head + 'On the way:done | Arrived:done | Work started:done | Ready:done | Done:current');
  assert.equal(states(F.visitSteps({ stage: 'returned' })), head + 'On the way:done | Arrived:done | Work started:done | Ready:done | Done:done');
});

test('the markup is the customer tracking list (same classes), marks the current step for screen readers, and escapes text', () => {
  const h = F.html({ steps: [{ label: 'Confirmed', state: 'done' }, { label: '<b>x</b>', state: 'current' }, { label: 'Later', state: 'todo' }], closed: false });
  assert.match(h, /<ol class="track-steps job-flow" aria-label="Job progress">/); assert.match(h, /<li class="done"><i aria-hidden="true"><\/i><span>Confirmed<\/span><\/li>/);
  assert.match(h, /<li class="now" aria-current="step">/); assert.match(h, /&lt;b&gt;x&lt;\/b&gt;/); assert.match(h, /<li class="todo">/);
});

test('the garage job screen and the technician page both show it, and their pages load the script', () => {
  assert.match(read('assets/js/garage.js'), /win\.MXP_JOBFLOW\.garageSteps\(j\)/); assert.match(read('assets/js/garage.js'), /class: 'g-card g-flow'/);   // built with DOM nodes, not innerHTML: the garage app forbids innerHTML assert.match(read('assets/js/job.js'), /MXP_JOBFLOW\.html\(window\.MXP_JOBFLOW\.visitSteps\(d\)\)/);
  assert.match(read('garage/index.html'), /job-flow\.js/); assert.match(read('job/index.html'), /job-flow\.js/);
  assert.match(read('assets/css/garage.css'), /\.g-flow \.track-steps li\.now/);
});
