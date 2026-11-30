/* The job's progress for the PARTNER, the same kind of step list the customer sees on their tracking page: Confirmed, Assigned to you, and on.
   One list for a garage job (/garage/) and one for a technician visit (/job/). Pure (state in, markup out), so node --test can check it. No inline script (CSP). */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api; else root.MXP_JOBFLOW = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  /* Each step is done when its test is true. The first step that is not done is the current one; the rest are still to come. */
  function build(defs, closed) {
    var cur = -1;
    var list = defs.map(function (d, i) { var done = !closed && !!d[1]; if (!done && cur < 0 && !closed) cur = i; return { label: d[0], state: done ? 'done' : 'todo' }; });
    if (cur >= 0) list[cur].state = 'current';
    return { steps: list, closed: !!closed };
  }
  /* A garage job. status: sent | received | in_work | ready | returned | cancelled. pay: { paid } once the bill is made. */
  function garageSteps(j) {
    j = j || {};
    var st = String(j.status || 'sent'), cancelled = st === 'cancelled' || j.customer_cancelled === true;
    var after = { received: 1, in_work: 1, ready: 1, returned: 1 }, work = { in_work: 1, ready: 1, returned: 1 }, ready = { ready: 1, returned: 1 };
    var paid = !!(j.pay && j.pay.paid === true) || st === 'returned';
    return build([['Confirmed', true], ['Assigned to you', true], ['Vehicle received', after[st]], ['Work started', work[st]], ['Ready', ready[st]], ['Payment', paid && !!ready[st]], ['Returned', st === 'returned']], cancelled);
  }
  /* A technician visit. stage: '' | on_the_way | arrived | started | repair_doorstep | picked_up | ready | returned. */
  function visitSteps(d) {
    d = d || {};
    var ORDER = ['on_the_way', 'arrived', 'started', 'repair_doorstep', 'picked_up', 'ready', 'returned'], idx = ORDER.indexOf(String(d.stage || ''));
    // Each step is done once it has been reached; the next one is the current one (the same rule as the garage list above).
    return build([['Confirmed', true], ['Assigned to you', true], ['On the way', idx >= 0], ['Arrived', idx >= 1], ['Work started', idx >= 2], ['Ready', idx >= 5], ['Done', idx === 6]], d.cancelled === true);
  }
  function html(flow) {
    var f = flow || { steps: [] };
    return '<ol class="track-steps job-flow' + (f.closed ? ' closed' : '') + '" aria-label="Job progress">' + f.steps.map(function (s) {
      var cls = f.closed ? 'todo' : s.state === 'done' ? 'done' : s.state === 'current' ? 'now' : 'todo';
      return '<li class="' + cls + '"' + (cls === 'now' ? ' aria-current="step"' : '') + '><i aria-hidden="true"></i><span>' + esc(s.label) + '</span></li>';
    }).join('') + '</ol>';
  }
  return { garageSteps: garageSteps, visitSteps: visitSteps, html: html };
});
