/* Mechanix Pro Garage training: a practice version of the garage app at /garage/training/.
   Nothing here is real and nothing is sent anywhere: no network calls, no real names, numbers or addresses.
   DOM nodes only (no HTML strings, no inline styles), so it works under the site's CSP. Progress is kept in this phone's localStorage only. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api; else { root.MXP_TRAINING = api; if (root.document) api.start(root); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var KEY = 'mxp_garage_training';

  /* Lesson kinds: tap (press the right button), checks (tick everything), odo (type a number), code (type the customer's code), estimate (build lines), read (just read, then Next). */
  var LESSONS = [
    { id: 'home', title: 'Your home screen', kind: 'tap', say: 'This is what you see after you enter your PIN. The big switch says if your shop is Open or Closed. Jobs only come when you are Open.',
      why: 'A closed shop gets no new jobs, so switch it on when you are ready to work.', task: 'Tap Open my shop.',
      screen: { title: 'Good morning, Sample Garage', rows: [['Today', '0 jobs'], ['Shop', 'Closed']], buttons: [{ t: 'Open my shop', ok: true, good: 'Shop is Open. New jobs can reach you now.' }, { t: 'Get my jobs', hint: 'First switch the shop to Open, then get your jobs.' }] } },
    { id: 'offer', title: 'A job offer arrives', kind: 'tap', say: 'A new job rings and vibrates your phone. You see the bike, the work needed and the pickup area. Take it fast: the first garage to accept gets the job.',
      why: 'If you cannot do the job, decline with a reason. It is better than leaving the customer waiting.', task: 'Tap Accept job.',
      screen: { title: 'New job', rows: [['Vehicle', 'Sample Bike 150cc'], ['Work needed', 'Brake noise, general check'], ['Area', 'Sample Nagar']], buttons: [{ t: 'Accept job', ok: true, good: 'Job accepted. The address is now unlocked for you.' }, { t: 'Decline with a reason', hint: 'You can decline when you cannot do it. For this practice, accept the job.' }] } },
    { id: 'navigate', title: 'Go to the customer', kind: 'tap', say: 'The customer address shows only on a job you accepted, and only while it is open. Use the Navigate button to open the map.',
      why: 'The address is private. Do not copy it, share it or use it for anything else.', task: 'Tap Navigate.',
      screen: { title: 'Go to pickup', rows: [['Address', '[Customer address shown here]'], ['Vehicle', 'Sample Bike 150cc']], buttons: [{ t: 'Navigate', ok: true, good: 'The map opens with the route.' }, { t: 'Call customer', hint: 'Navigate first. Call only if you cannot find the place.' }] } },
    { id: 'phone', title: 'Calling the customer', kind: 'tap', say: 'If you cannot find the address, use Call customer inside the app. Every view of the number is recorded.',
      why: 'Use the number only for this job. Never save it, share it or message the customer outside the job.', task: 'Tap Call customer.',
      screen: { title: 'Cannot find the place?', rows: [['Customer', 'Sample Customer'], ['Number', 'Shown only inside the app']], buttons: [{ t: 'Call customer', ok: true, good: 'The phone dialer opens. Always be polite and say you are from Mechanix Pro.' }, { t: 'Skip', hint: 'This lesson is about calling. Tap Call customer.' }] } },
    { id: 'receive', title: 'Receive the vehicle', kind: 'checks', say: 'Before you touch the bike, record its condition. This protects you and the customer if there is a question later.',
      why: 'Photos and notes made now are your proof of how the bike arrived.', task: 'Tick every check, then tap Vehicle received.',
      checks: ['Odometer reading noted', 'Photos of all four sides taken', 'Existing scratches or damage written down', 'Fuel level noted', 'Key and documents handed over'], doneBtn: 'Vehicle received', good: 'Vehicle received is recorded. You can now send an estimate.' },
    { id: 'code', title: 'The customer’s 4-digit code', kind: 'code', code: '4821', say: 'The customer has a 4-digit code on their phone. Ask them for it. It proves the right person handed over the bike.',
      why: 'Too many wrong tries lock the code. If that happens, tap Help and message the team.', task: 'The customer’s phone shows 4821. Type it in and tap Check code.' },
    { id: 'estimate', title: 'Build the estimate', kind: 'estimate', say: 'List every part and every labour charge as a separate line, before GST. For each part, say Genuine or Equivalent. Then give the hours of work or the return day.',
      why: 'The customer sees nothing until the Mechanix Pro team reviews it. A clear, honest estimate gets approved faster.', task: 'Add a part line and mark it Genuine, add a labour line, then Send estimate.' },
    { id: 'approval', title: 'Team changes and customer approval', kind: 'read', say: 'The team may change a line or a price before it reaches the customer. You can see the latest quote on the job, with a Changed by Mechanix Pro list showing what moved.',
      why: 'You can only start work after the customer approves the quote. The job shows Work can start once the customer approves.', task: 'Read this, then tap Next.',
      screen: { title: 'Quote v1: waiting for approval', rows: [['Front brake pads', '₹800'], ['Fitting', '₹250'], ['GST 18%', '₹189'], ['Total', '₹1,239']], note: 'Changed by Mechanix Pro: Fitting ₹200 to ₹250' } },
    { id: 'edit', title: 'Found another problem', kind: 'tap', say: 'While working you may find something new, or a price may change. Even after approval you can update the estimate. Nothing is lost: it starts from the current quote.',
      why: 'The team reviews it and the customer approves a new quote before you do the extra work.', task: 'Tap Edit estimate or add a new issue.',
      screen: { title: 'Repair estimate', rows: [['Quote v1', 'Approved by the customer']], buttons: [{ t: 'Edit estimate or add a new issue', ok: true, good: 'The lines open for editing. Add the new issue, then send it for review.' }, { t: 'Start extra work now', hint: 'Do not do extra work before the customer approves the new quote.' }] } },
    { id: 'work', title: 'Work and Ready for return', kind: 'tap', say: 'Tap Work started once the customer has approved. Take photos as you go: the customer can watch progress. When it is finished, tap Ready for return.',
      why: 'Progress photos build trust and cut down calls from the customer.', task: 'Tap Ready for return.',
      screen: { title: 'In work', rows: [['Quote', 'Approved'], ['Progress', 'Work started, 2 photos']], buttons: [{ t: 'Ready for return', ok: true, good: 'The customer is told the bike is ready.' }, { t: 'Cancel job', hint: 'To cancel a job, use Cancel request and give a reason. This job is finished, so tap Ready for return.' }] } },
    { id: 'pay', title: 'Collecting payment', kind: 'tap', say: 'Collect payment online first: show the QR or send the link on WhatsApp. Cash or UPI to you is only for a customer who wants to inspect the bike first.',
      why: 'Online payment is recorded automatically, so your settlement is clear.', task: 'Tap Collect payment online.',
      screen: { title: 'Collect payment', rows: [['Customer bill', '₹1,239'], ['Paid so far', '₹0'], ['Pending from customer', '₹1,239']], buttons: [{ t: 'Collect payment online', ok: true, good: 'The customer pays by QR or link. Once paid, the job shows as paid.' }, { t: 'Customer wants to inspect first', hint: 'Use this only when the customer asks to inspect first. Online comes first.' }] } },
    { id: 'money', title: 'Money and Pending amount', kind: 'read', say: 'The Money tab shows the Pending amount: what Mechanix Pro owes you, what you owe Mechanix Pro, and the net. When you collect cash yourself, you hold the commission part for Mechanix Pro.',
      why: 'Check Money weekly. If a figure looks wrong, tap Help and message the team with the booking number.', task: 'Read this, then tap Next.',
      screen: { title: 'Pending amount', rows: [['Mechanix Pro must pay you', '₹2,400'], ['You must pay Mechanix Pro', '₹300'], ['Net: Mechanix Pro pays you', '₹2,100']], note: 'Sample figures for practice.' } }
  ];

  var QUIZ = [
    { q: 'A job offer arrives and you cannot do it. What do you do?', a: ['Ignore it', 'Decline with a reason', 'Accept and cancel later'], ok: 1 },
    { q: 'Who can you share the customer’s address and number with?', a: ['A friend who can help', 'Nobody. Use them only for this job', 'Anyone at the garage'], ok: 1 },
    { q: 'When can work start?', a: ['As soon as the bike arrives', 'After the customer approves the quote', 'After the team calls you'], ok: 1 },
    { q: 'You find another problem after approval. What now?', a: ['Fix it and add it to the bill', 'Edit the estimate or add a new issue and send it for review', 'Tell the customer to pay cash'], ok: 1 },
    { q: 'How should you collect payment first?', a: ['Cash', 'Online by QR or link', 'Bank transfer to the owner'], ok: 1 },
    { q: 'The customer’s code is locked after wrong tries. What do you do?', a: ['Keep guessing', 'Tap Help and message the team', 'Skip the code'], ok: 1 }
  ];

  function load(win) { try { var j = JSON.parse(win.localStorage.getItem(KEY) || '{}'); return { done: Number(j.done) || 0, passed: !!j.passed }; } catch (e) { return { done: 0, passed: false }; } }
  function save(win, s) { try { win.localStorage.setItem(KEY, JSON.stringify({ done: s.done, passed: s.passed })); } catch (e) {} }
  /** Score a quiz: answers is an array of chosen option indexes. Passing needs all but one right. */
  function score(answers) { var n = 0; QUIZ.forEach(function (q, i) { if (answers[i] === q.ok) n++; }); return { right: n, total: QUIZ.length, pass: n >= QUIZ.length - 1 }; }
  /** The estimate lesson is done when there is a Genuine/Equivalent part line, a labour line and every line has a name and an amount. */
  function estimateOk(lines) {
    var parts = false, labour = false;
    for (var i = 0; i < lines.length; i++) { var l = lines[i]; if (String(l.name || '').trim().length < 2 || !(Number(l.amount) >= 0) || l.amount === '') return false; if (l.kind === 'parts') { if (l.part_type !== 'genuine' && l.part_type !== 'equivalent') return false; parts = true; } if (l.kind === 'labour') labour = true; }
    return parts && labour;
  }

  function start(win) {
    var d = win.document, app = d.getElementById('app'); if (!app) return;
    var P = load(win), S = { i: Math.min(P.done, LESSONS.length), msg: null, ok: false, checks: {}, odo: '', code: '', lines: [{ kind: 'parts', name: '', amount: '', part_type: '' }, { kind: 'labour', name: '', amount: '' }], answers: [], result: null };
    function el(tag, attrs, kids) {
      var n = d.createElement(tag); attrs = attrs || {};
      Object.keys(attrs).forEach(function (k) { var v = attrs[k]; if (v == null || v === false) return; if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v; else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? '' : v); });
      (kids || []).forEach(function (c) { if (c == null || c === false) return; n.appendChild(typeof c === 'string' ? d.createTextNode(c) : c); }); return n;
    }
    function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
    function next() { S.i++; S.msg = null; S.ok = false; S.checks = {}; S.odo = ''; S.code = ''; P.done = Math.max(P.done, S.i); save(win, P); render(); try { win.scrollTo(0, 0); } catch (e) {} }
    function hint(t) { S.msg = t; S.ok = false; render(); }
    function good(t) { S.msg = t; S.ok = true; render(); }
    function restart() { P = { done: 0, passed: false }; save(win, P); S.i = 0; S.msg = null; S.ok = false; S.answers = []; S.result = null; render(); }

    function top(n, total) {
      return el('div', {}, [el('div', { class: 'tr-bar' }, [el('span', { class: 'tr-demo', text: 'PRACTICE: nothing here is real' }), el('button', { class: 'tr-link', type: 'button', id: 'trRestart', text: 'Start again', onclick: restart })]),
        el('div', { class: 'tr-prog', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(total), 'aria-valuenow': String(n) }, [el('i', { class: 'tr-w' + n })])]);
    }
    function coach(L, n) {
      return el('section', { class: 'tr-coach', 'aria-live': 'polite' }, [el('p', { class: 'tr-why', text: 'Lesson ' + (n + 1) + ' of ' + LESSONS.length }), el('h1', { text: L.title }), el('p', { text: L.say }), el('p', { class: 'tr-why', text: L.why }), el('p', { class: 'tr-do', text: L.task })]);
    }
    function feedback() { return S.msg ? el('p', { class: S.ok ? 'tr-good' : 'tr-hint', role: 'status', text: S.msg }) : null; }
    function nextBtn(label) { return el('button', { class: 'tr-btn tr-hot g-btn g-btn-primary', type: 'button', id: 'trNext', text: label || 'Next', onclick: next }); }

    function screenFor(L) {
      var sc = L.screen, kids = [el('h2', { text: sc.title })];
      sc.rows.forEach(function (r) { kids.push(el('div', { class: 'tr-row' }, [el('span', { class: 'tr-sub', text: r[0] }), el('b', { text: r[1] })])); });
      if (sc.note) kids.push(el('p', { class: 'tr-hint', text: sc.note }));
      if (L.kind === 'read') { kids.push(el('div', { class: 'tr-btns' }, [nextBtn('Next')])); return el('div', { class: 'tr-phone' }, kids); }
      var btns = (sc.buttons || []).map(function (b) {
        return el('button', { class: 'tr-btn' + (b.ok ? ' tr-hot' : ''), type: 'button', 'data-ok': b.ok ? '1' : '0', text: b.t, disabled: S.ok || null, onclick: function () { if (b.ok) good(b.good); else hint(b.hint); } });
      });
      kids.push(el('div', { class: 'tr-btns' }, btns)); return el('div', { class: 'tr-phone' }, kids);
    }
    function checksFor(L) {
      var kids = [el('h2', { text: 'Receive the vehicle' })], all = L.checks.every(function (c, i) { return S.checks[i]; });
      L.checks.forEach(function (c, i) { kids.push(el('label', { class: 'tr-check' }, [el('input', { type: 'checkbox', checked: S.checks[i] ? true : null, disabled: S.ok || null, onchange: function (e) { S.checks[i] = e.target.checked; S.msg = null; render(); } }), c])); });
      kids.push(el('div', { class: 'tr-btns' }, [el('button', { class: 'tr-btn' + (all ? ' tr-hot' : ''), type: 'button', id: 'trDone', text: L.doneBtn, disabled: S.ok || null, onclick: function () { if (!all) return hint('Tick every check first. Skipping them is how disputes start.'); good(L.good); } })]));
      return el('div', { class: 'tr-phone' }, kids);
    }
    function codeFor(L) {
      return el('div', { class: 'tr-phone' }, [el('h2', { text: 'Ask the customer for the code' }), el('div', { class: 'tr-cust' }, [el('b', { text: 'Customer’s phone: ' + L.code }), el('p', { class: 'tr-sub', text: 'Practice code. A real code is different every time.' })]),
        el('input', { class: 'tr-input', id: 'trCode', type: 'text', inputmode: 'numeric', maxlength: '4', placeholder: '4-digit code', 'aria-label': '4-digit code', value: S.code, disabled: S.ok || null, oninput: function (e) { S.code = e.target.value.replace(/\D/g, '').slice(0, 4); e.target.value = S.code; } }),
        el('div', { class: 'tr-btns' }, [el('button', { class: 'tr-btn tr-hot', type: 'button', id: 'trCheck', text: 'Check code', disabled: S.ok || null, onclick: function () { if (S.code === L.code) good('Code accepted. The handover is confirmed.'); else hint('That code is not right. Ask the customer to read it again. Too many wrong tries lock it.'); } })])]);
    }
    function estimateFor() {
      var kids = [el('h2', { text: 'Repair estimate' })];
      S.lines.forEach(function (l, i) {
        kids.push(el('div', { class: 'tr-row' }, [el('span', { class: 'tr-sub', text: l.kind === 'parts' ? 'Parts' : 'Labour' })]));
        if (l.kind === 'parts') kids.push(el('select', { class: 'tr-input', 'aria-label': 'Genuine or Equivalent', disabled: S.ok || null, onchange: function (e) { l.part_type = e.target.value; } }, [['', 'Genuine or Equivalent?'], ['genuine', 'Genuine'], ['equivalent', 'Equivalent']].map(function (o) { return el('option', { value: o[0], selected: l.part_type === o[0] ? true : null, text: o[1] }); })));
        kids.push(el('input', { class: 'tr-input', type: 'text', maxlength: '80', placeholder: l.kind === 'parts' ? 'What (e.g. Front brake pads)' : 'What (e.g. Fitting)', 'aria-label': 'Line ' + (i + 1) + ' name', value: l.name, disabled: S.ok || null, oninput: function (e) { l.name = e.target.value; } }));
        kids.push(el('input', { class: 'tr-input', type: 'number', inputmode: 'decimal', min: '0', placeholder: '₹ before GST', 'aria-label': 'Line ' + (i + 1) + ' amount', value: l.amount, disabled: S.ok || null, oninput: function (e) { l.amount = e.target.value; } }));
      });
      kids.push(el('input', { class: 'tr-input', type: 'number', inputmode: 'numeric', min: '1', max: '72', placeholder: 'Estimated hours (1 to 72)', 'aria-label': 'Estimated hours', value: S.odo, disabled: S.ok || null, oninput: function (e) { S.odo = e.target.value; } }));
      kids.push(el('div', { class: 'tr-btns' }, [el('button', { class: 'tr-btn tr-hot', type: 'button', id: 'trSend', text: 'Send estimate', disabled: S.ok || null, onclick: function () {
        if (!estimateOk(S.lines)) return hint('Add one Parts line marked Genuine or Equivalent and one Labour line. Every line needs a name and an amount.');
        var h = Number(S.odo); if (!(h >= 1 && h <= 72)) return hint('Give the estimated hours, from 1 to 72.');
        good('Sent. It is now with the Mechanix Pro team. The customer sees nothing until they approve.'); } })]));
      return el('div', { class: 'tr-phone' }, kids);
    }

    function lesson() {
      var L = LESSONS[S.i], body;
      if (L.kind === 'checks') body = checksFor(L); else if (L.kind === 'code') body = codeFor(L); else if (L.kind === 'estimate') body = estimateFor(); else body = screenFor(L);
      var kids = [top(S.i, LESSONS.length + 1), coach(L, S.i), body, feedback()];
      if (S.ok) kids.push(el('div', { class: 'tr-foot' }, [nextBtn(S.i === LESSONS.length - 1 ? 'Go to the quiz' : 'Next lesson')]));
      return el('div', { class: 'tr-wrap' }, kids);
    }
    function quiz() {
      var kids = [top(LESSONS.length, LESSONS.length + 1), el('section', { class: 'tr-coach' }, [el('h1', { text: 'Quick quiz' }), el('p', { text: 'Six questions. Get at least five right.' })])];
      QUIZ.forEach(function (q, qi) {
        kids.push(el('fieldset', { class: 'tr-q' }, [el('legend', { text: (qi + 1) + '. ' + q.q })].concat(q.a.map(function (opt, oi) {
          return el('label', {}, [el('input', { type: 'radio', name: 'q' + qi, value: String(oi), checked: S.answers[qi] === oi ? true : null, onchange: function () { S.answers[qi] = oi; } }), opt]);
        }))));
      });
      kids.push(el('button', { class: 'tr-btn tr-hot', type: 'button', id: 'trScore', text: 'Check my answers', onclick: function () {
        if (S.answers.filter(function (a) { return a != null; }).length < QUIZ.length) return hint('Answer all six questions.');
        S.result = score(S.answers); if (S.result.pass) { P.passed = true; P.done = LESSONS.length + 1; save(win, P); } S.msg = null; render(); } }));
      kids.push(feedback());
      return el('div', { class: 'tr-wrap' }, kids);
    }
    function result() {
      var r = S.result, kids = [top(LESSONS.length + 1, LESSONS.length + 1), el('section', { class: 'tr-coach' }, [el('h1', { text: r.pass ? 'You passed' : 'Nearly there' }), el('p', { class: 'tr-score', text: r.right + ' of ' + r.total + ' right' }),
        el('p', { text: r.pass ? 'You know the garage app flow. Open your own garage link to start with real jobs. If you are unsure at any time, tap Help in the app and message the team.' : 'Go through the lessons again, then retry the quiz. You need at least five right.' })])];
      kids.push(el('div', { class: 'tr-btns' }, [r.pass ? el('a', { class: 'tr-btn', href: '/garage/', id: 'trOpenApp', text: 'Open my garage app' }) : null, el('button', { class: 'tr-btn', type: 'button', id: 'trAgain', text: r.pass ? 'Practise again' : 'Start the lessons again', onclick: restart })]));
      return el('div', { class: 'tr-wrap' }, kids);
    }
    function render() {
      clear(app);
      app.appendChild(S.result ? result() : S.i >= LESSONS.length ? quiz() : lesson());
    }
    render();
  }
  return { LESSONS: LESSONS, QUIZ: QUIZ, score: score, estimateOk: estimateOk, start: start };
});
