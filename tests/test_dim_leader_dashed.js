// 20.99: LEADER OR DASHED, PER NUMBER AND PER WALL. "Is it possible to switch between the
// dashed line dims between pictures and the leader line version, and have the ability to
// combo them, or convert them to leader line or just dashed lines" (Jordan), on a wall where
// adding A-C pushed every other number around: A tall, B over C in the middle (3" apart),
// D tall, A-C and C-D 6".
//   - Guides > Dimensions > Tight gaps: Leader | Dashed converts every number on the wall.
//   - A selected number has its own Leader | Dashed, so a wall can mix them.
//   - Dashed: the LINE moves out past the pieces with dashed extension lines; dashed lines are
//     placed before any leader is routed, and a number with no clean dashed place (a gap
//     between two stacked pieces) keeps its leader unless it was set dashed on its own.
// jsdom measures nothing, so the number's size is faked through _dimLabelPx.
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');
const root = path.join(__dirname, '..');
const APP = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const HTML = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const NL = String.fromCharCode(10);
const results = [];
const check = (label, fn) => { try { fn(); results.push({ label, ok: true }); } catch (e) { results.push({ label, ok: false, err: e.message }); } };

const dom = new JSDOM(HTML, { url: 'https://example.com/', pretendToBeVisual: true, runScripts: 'outside-only' });
const { window } = dom;
window.HTMLCanvasElement.prototype.getContext = () => ({});
window.fetch = () => Promise.reject(new Error('no network in test'));
global.window = window; global.document = window.document; global.navigator = window.navigator;
const quiet = console.error; console.error = () => {}; const qlog = console.log; console.log = () => {};
window.eval(APP + NL + [
  '_autosaveToldUser = true; window.__pushes = 0; pushHistory = function () { window.__pushes++; }; drawElevAll = function () { drawElevTargetedSpacing(); };',
  'window.__fx = {',
  '  setup: function (frames, extra) {',
  '    elevations = [Object.assign({ id: "w1", name: "W", wallW: 162, wallH: 108, frames: frames, dimOffsets: {} }, extra || {})];',
  '    currentElevIndex = 0; elevFrames = elevations[0].frames; elevUnit = "in";',
  '    elevResolvedWallW = 162; elevResolvedWallH = 108; elevScale = 6;',
  '    annotationStyle.dimEnds = "tick"; selectedDimId = null;',
  '  },',
  '  get elev() { return elevations[0]; },',
  '  select: function (id) { selectedDimId = id; },',
  '  mode: function (id) { return _dimModeOf(id); },',
  '  off: function (id) { return _dimAutoOff.m[id]; },',
  '  callouts: function () { return Object.keys(_dimAutoCallout.m).sort().join(); },',
  '};',
].join(NL));
console.error = quiet; console.log = qlog;
const fx = window.__fx, doc = window.document;
const F = (letter, x, y, w, h, dimTo) => ({ letter, x, y, w, h, active: true, dimTo: dimTo || [] });
const wall = () => [F('A', 36, 36, 30, 42, ['B', 'C']), F('B', 69, 58, 24, 18, ['C', 'D']), F('C', 72, 37, 18, 18, ['D']), F('D', 96, 36, 30, 42)];
window._dimLabelPx = () => ({ w: 70, h: 14 });   // a dual-unit number, 3"(76mm): wider than a 3" or 6" gap
const draw = (extra) => { fx.setup(wall(), extra); window.drawElevTargetedSpacing(); };
const lineOff = (id) => { const d = Array.prototype.find.call(doc.querySelectorAll('#dim-layer .arch-dim'), x => x.querySelector('[data-dim-mode-pick]') || true); return d; };

check('a wall is Leader until told otherwise, and nothing has its own style', () => {
  draw();
  ['spacing-h-A-B', 'spacing-h-A-C', 'spacing-v-B-C', 'spacing-h-C-D'].forEach(id => { if (fx.mode(id) !== 'leader') throw new Error(id + ' ' + fx.mode(id)); });
  if (!fx.callouts()) throw new Error('no number went out on a leader on this wall');
});

check('EXACT ASK: Dashed converts the whole wall: the side-by-side gaps move out with dashed lines', () => {
  draw();
  window.setDimModeAll('dashed');
  if (fx.elev.dimModeAll !== 'dashed') throw new Error('not stored');
  ['spacing-h-A-B', 'spacing-h-B-D', 'spacing-h-A-C', 'spacing-h-C-D'].forEach(id => {
    const o = fx.off(id);
    if (!(Math.abs(o) > 1)) throw new Error(id + ' line did not move out: ' + o);
  });
  if (!doc.querySelectorAll('#dim-layer .dim-leader').length) throw new Error('no dashed extension lines');
  if (/spacing-h-/.test(fx.callouts())) throw new Error('a side-by-side number is still on a leader: ' + fx.callouts());
});

check('EXACT BUG: A-C and C-D both go dashed (a leader placed first used to take their gutter)', () => {
  draw({ dimModeAll: 'dashed' });
  const ac = fx.off('spacing-h-A-C'), cd = fx.off('spacing-h-C-D');
  if (!(ac < -1 && cd < -1)) throw new Error('A-C ' + ac + ', C-D ' + cd + ': expected both under the group');
});

check('the stacked B-C gap has no clean dashed place, so on a Dashed wall it is not pushed across a frame', () => {
  draw({ dimModeAll: 'dashed' });
  const o = fx.off('spacing-v-B-C') || 0;
  if (Math.abs(o) > 1) throw new Error('B-C line moved ' + o + '": out past a frame');
});

check('EXACT ASK: one number can differ (a combo), and the wall says how many', () => {
  draw({ dimModeAll: 'dashed' });
  window.setDimMode('spacing-h-A-C', 'leader');
  window.drawElevTargetedSpacing();
  if (fx.mode('spacing-h-A-C') !== 'leader' || fx.mode('spacing-h-C-D') !== 'dashed') throw new Error('modes ' + fx.mode('spacing-h-A-C') + ' / ' + fx.mode('spacing-h-C-D'));
  if (fx.callouts().indexOf('spacing-h-A-C') < 0) throw new Error('A-C not on a leader: ' + fx.callouts());
  if (Math.abs(fx.off('spacing-h-C-D')) < 1) throw new Error('C-D lost its dashed line');
  if (doc.getElementById('dimModeMixed').textContent !== '1 set by hand') throw new Error('row says: ' + doc.getElementById('dimModeMixed').textContent);
});

check('set Dashed on its own, a number goes dashed even with no clean place', () => {
  draw();
  window.setDimMode('spacing-v-B-C', 'dashed');
  window.drawElevTargetedSpacing();
  if (!(Math.abs(fx.off('spacing-v-B-C')) > 1)) throw new Error('not dashed: ' + fx.off('spacing-v-B-C'));
});

check('Leader for the wall converts everything back, dropping own styles and dragged lines', () => {
  draw({ dimModeAll: 'dashed', dimMode: { 'spacing-h-A-C': 'dashed' }, dimOffsets: { 'spacing-h-C-D': -9, 'spacing-h-C-D-lbl': 2 } });
  window.setDimModeAll('leader');
  const e = fx.elev;
  if (e.dimModeAll || e.dimMode || 'spacing-h-C-D' in e.dimOffsets) throw new Error(JSON.stringify({ all: e.dimModeAll, m: e.dimMode, o: e.dimOffsets }));
  if (fx.mode('spacing-h-C-D') !== 'leader') throw new Error('C-D still ' + fx.mode('spacing-h-C-D'));
});

check('a line dragged by hand (older projects) reads as dashed', () => {
  draw({ dimOffsets: { 'spacing-h-A-C': -12 } });
  if (fx.mode('spacing-h-A-C') !== 'dashed') throw new Error(fx.mode('spacing-h-A-C'));
});

check('the selected number shows Leader | Dashed, lit on what is drawn, and switches it alone', () => {
  draw();
  fx.select('spacing-h-A-C'); window.drawElevTargetedSpacing();
  const pill = doc.querySelector('#dim-layer .dim-mode-pill');
  if (!pill) throw new Error('no switch on the selected number');
  const lit = pill.querySelector('.active');
  if (!lit || lit.getAttribute('data-dim-mode-pick') !== 'leader') throw new Error('lit: ' + (lit && lit.getAttribute('data-dim-mode-pick')));
  window.__pushes = 0;
  pill.querySelector('[data-dim-mode-pick="dashed"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  if (fx.mode('spacing-h-A-C') !== 'dashed' || fx.mode('spacing-h-C-D') !== 'leader') throw new Error('switched ' + fx.mode('spacing-h-A-C') + ' / C-D ' + fx.mode('spacing-h-C-D'));
  if (!window.__pushes) throw new Error('no undo step');
  if (doc.querySelectorAll('#dim-layer .dim-mode-pill').length !== 1) throw new Error('switch shown on more than the selected number');
});

check('Guides > Dimensions has the wall switch, lit on the wall default', () => {
  draw({ dimModeAll: 'dashed' });
  const row = doc.getElementById('dimModeRow');
  if (!row) throw new Error('no Tight gaps row');
  const on = row.querySelector('.frame-tab.active');
  if (!on || on.getAttribute('data-dim-mode') !== 'dashed') throw new Error('lit: ' + (on && on.getAttribute('data-dim-mode')));
});

check('Reset dimension positions also drops the per-number styles', () => {
  draw({ dimMode: { 'spacing-h-A-C': 'dashed' } });
  window.resetDimOffsets();
  if (fx.elev.dimMode) throw new Error('kept ' + JSON.stringify(fx.elev.dimMode));
});

results.forEach(r => console.log((r.ok ? 'PASS: ' : 'FAIL: ') + r.label + (r.ok ? '' : ' -- ' + r.err)));
const failed = results.filter(r => !r.ok);
if (failed.length) { console.log(failed.length + ' FAILURE(S)'); process.exit(1); }
console.log('ALL PASSED (' + results.length + ')');
process.exit(0);
