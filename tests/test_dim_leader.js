// 20.90: A NUMBER THAT WILL NOT FIT ITS GAP GOES OUT ON A LEADER, AND NO DIMENSION LINE
// RUNS OVER A FRAME.
//
// Reported with three screenshots: a stack of two frames 2" apart, a large frame 3" to the
// left and another 3" to the right. The 2" number sat on the frames (auto placement moved
// the whole line along the column), and dragged clear, the line came with it and its dashed
// extension lines ran straight across the large frame. Asked: "what do other softwares do",
// then "do one and two":
//   1. AutoCAD / Revit: the dimension line stays where it measures and only the number
//      moves, on a leader. Here the leader leaves the line through the gap and, when the
//      columns either side are too close, turns once in the gutter to reach open space.
//   2. Revit stops witness lines short of what they cross: extension lines and leaders are
//      broken where they pass over a frame.
// Also: the number's hover tip was long enough to cover the number beside it.
// jsdom measures nothing, so the number's size is faked through _dimLabelPx.
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const root = path.join(__dirname, '..');
const APP = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const HTML = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const NL = String.fromCharCode(10);

const results = [];
const check = (label, fn) => {
  try { fn(); results.push({ label, ok: true }); }
  catch (e) { results.push({ label, ok: false, err: e.message + (process.env.DBG ? e.stack : '') }); }
};

const dom = new JSDOM(HTML, { url: 'https://example.com/', pretendToBeVisual: true, runScripts: 'outside-only' });
const { window } = dom;
window.HTMLCanvasElement.prototype.getContext = () => ({});
window.fetch = () => Promise.reject(new Error('no network in test'));
global.window = window; global.document = window.document; global.navigator = window.navigator;
const quiet = console.error; console.error = () => {}; const qlog = console.log; console.log = () => {};
window.eval(APP + NL + [
  '_autosaveToldUser = true; pushHistory = function () {}; drawElevAll = function () { drawElevTargetedSpacing(); };   // jsdom has no layout: the real one recomputes elevScale from nothing',
  'window.__fx = {',
  '  setup: function (frames, extra) {',
  '    elevations = [Object.assign({ id: "w1", name: "W", wallW: 216, wallH: 108, frames: frames, dimOffsets: {} }, extra || {})];',
  '    currentElevIndex = 0; elevFrames = elevations[0].frames; elevUnit = "in";',
  '    elevResolvedWallW = 216; elevResolvedWallH = 108; elevScale = 5;',
  '    annotationStyle.dimEnds = "tick";',
  '  },',
  '  get elev() { return elevations[0]; },',
  '  select: function (id) { selectedDimId = id; },',
  '  get flip() { return _selDimFlip; },',
  '};',
].join(NL));
console.error = quiet; console.log = qlog;
const fx = window.__fx;
const doc = window.document;

// The screenshot's wall, inches, y up. A large frame, then 3" to a stack of two cork frames
// 2" apart (B over C), then 3" to a white frame, then two more.
const F = (letter, x, y, w, h, dimTo) => ({ letter, x, y, w, h, active: true, dimTo: dimTo || [] });
const wall = () => [
  F('A', 40, 40, 40, 28),
  F('B', 83, 55, 17, 17, ['C']),
  F('C', 83, 36, 17, 17),
  F('D', 103, 38, 26, 32),
  F('E', 135, 45, 17, 17),
  F('G', 155, 44, 25, 19),
];
// A dual-unit number, 70 x 14 px: 14" x 2.8" at 5 px/in. Far taller than the 2" gap.
window._dimLabelPx = () => ({ w: 70, h: 14 });
const ID = 'spacing-v-B-C';
const draw = (extra) => { fx.setup(wall(), extra); window.drawElevTargetedSpacing(); };
const dimOf = (id) => Array.prototype.find.call(doc.querySelectorAll('#dim-layer .arch-dim'), d => {
  const l = d.querySelector('.arch-label-new'); return l && d.getAttribute('data-callout') !== null;
});
// Every frame as a px rect in the wall's own coords (left, bottom), padded in by 0.5px.
const framesPx = () => wall().map(f => ({ l: f.x * 5 + 0.5, r: (f.x + f.w) * 5 - 0.5, b: f.y * 5 + 0.5, t: (f.y + f.h) * 5 - 0.5, letter: f.letter }));
const rectOf = (el) => {
  const s = el.style, l = parseFloat(s.left), b = parseFloat(s.bottom);
  const w = parseFloat(s.width) || 1, h = parseFloat(s.height) || 1;
  return { l, r: l + w, b, t: b + h };
};
const over = (a, f) => a.l < f.r && a.r > f.l && a.b < f.t && a.t > f.b;

// ── 1. the leader ─────────────────────────────────────────────────────────
check('EXACT BUG: the 2" stack number goes out on a leader and covers no frame', () => {
  draw();
  const c = window.getDimCallout(ID);
  if (!c) throw new Error('no leader position for a number taller than its gap');
  const dim = dimOf(ID);
  if (!dim) throw new Error('the dim was not drawn on a leader');
  const lbl = dim.querySelector('.arch-label-new');
  // The number's rect in wall px: the dim box plus the label's left/bottom, centred.
  const dl = parseFloat(dim.style.left), db = parseFloat(dim.style.bottom);
  const cx = dl + parseFloat(lbl.style.left), cy = db + parseFloat(lbl.style.bottom);
  const num = { l: cx - 35, r: cx + 35, b: cy - 7, t: cy + 7 };
  const on = framesPx().filter(f => over(num, f)).map(f => f.letter);
  if (on.length) throw new Error('number sits on ' + on.join(',') + ' at ' + JSON.stringify(num));
});

check('EXACT BUG: the line itself stays in the gap it measures', () => {
  draw();
  const dim = dimOf(ID);
  if (parseFloat(dim.getAttribute('data-line-off')) !== 0) throw new Error('line moved: ' + dim.getAttribute('data-line-off'));
  const x = parseFloat(dim.style.left) / 5;
  if (x < 83 || x > 100) throw new Error('line left the column: x = ' + x);
  if (doc.querySelectorAll('#dim-layer .dim-leader').length) throw new Error('extension lines drawn for a line that never left its gap');
});

check('the leader is drawn, solid, and crosses no frame', () => {
  draw();
  const segs = doc.querySelectorAll('#dim-layer .dim-callout');
  if (!segs.length) throw new Error('no leader drawn');
  Array.prototype.forEach.call(segs, s => {
    if (s.getAttribute('data-svg-pen') !== 'line') throw new Error('leader has no pen, exports would drop or misweight it');
    if (s.getAttribute('data-svg-dash')) throw new Error('leader is dashed');
    const on = framesPx().filter(f => over(rectOf(s), f)).map(f => f.letter);
    if (on.length) throw new Error('leader crosses ' + on.join(','));
  });
});

check('the leader exports at half the dimension pen, as the screen draws it', () => {
  draw();
  const s = doc.querySelector('#dim-layer .dim-callout');
  if (window._elevPenWeight(s) !== window._dimLineWeight() * 0.5) throw new Error('pen ' + window._elevPenWeight(s) + ' vs line ' + window._dimLineWeight());
});

check('a number that fits its gap is left in its line, with no leader', () => {
  window._dimLabelPx = () => ({ w: 2, h: 1 });
  try { draw(); } finally { window._dimLabelPx = () => ({ w: 70, h: 14 }); }
  if (doc.querySelectorAll('#dim-layer [data-callout]').length) throw new Error('a leader for a number that fits');
  if (doc.querySelectorAll('#dim-layer .dim-callout').length) throw new Error('leader pieces drawn');
});

check('nothing is stored until the designer moves the number', () => {
  draw();
  if (fx.elev.dimCallout) throw new Error('stored: ' + JSON.stringify(fx.elev.dimCallout));
  if (Object.keys(fx.elev.dimOffsets).length) throw new Error('dimOffsets written: ' + JSON.stringify(fx.elev.dimOffsets));
});

// ── dragging, flipping, resetting a number on a leader ─────────────────────
const dragArrow = (dir, dxPx, dyPx) => {
  fx.select(ID); window.drawElevTargetedSpacing();
  const dim = dimOf(ID);
  const arrows = dim.querySelectorAll('.dim-arrow');
  const idx = { left: 0, right: 1, up: 2, down: 3 }[dir];
  const a = arrows[idx];
  if (!a) throw new Error('no ' + dir + ' arrow');
  a.dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true, clientX: 100, clientY: 100 }));
  doc.dispatchEvent(new window.MouseEvent('mousemove', { bubbles: true, clientX: 100 + dxPx, clientY: 100 + dyPx }));
  doc.dispatchEvent(new window.MouseEvent('mouseup', { bubbles: true }));
};
check('EXACT ASK: dragging moves the number, the leader follows, and the line stays put', () => {
  draw();
  const before = window.getDimCallout(ID);
  dragArrow('right', 25, 0);             // 25px = 5"
  const st = fx.elev.dimCallout && fx.elev.dimCallout[ID];
  if (!st) throw new Error('the move was not stored');
  if (Math.abs(st.x - (before.x + 5)) > 1e-6 || Math.abs(st.y - before.y) > 1e-6) throw new Error('moved to ' + JSON.stringify(st) + ' from ' + JSON.stringify(before));
  if (typeof fx.elev.dimOffsets[ID] === 'number') throw new Error('the drag moved the line');
  dragArrow('up', 0, -10);               // up the page = +y
  const st2 = fx.elev.dimCallout[ID];
  if (Math.abs(st2.y - (st.y + 2)) > 1e-6 || Math.abs(st2.x - st.x) > 1e-6) throw new Error('up moved to ' + JSON.stringify(st2));
});

check('a number the designer placed is kept there, not re-placed by the drawing', () => {
  draw({ dimCallout: { [ID]: { x: 30, y: 4 } } });
  const c = window.getDimCallout(ID);
  if (!c || !c.stored || c.x !== 30 || c.y !== 4) throw new Error(JSON.stringify(c));
  if (dimOf(ID).getAttribute('data-callout') !== 'stored') throw new Error('not drawn from the stored place');
});

check('flip mirrors a number on a leader across its line', () => {
  draw({ dimCallout: { [ID]: { x: 30, y: 4 } } });
  fx.select(ID); window.drawElevTargetedSpacing();
  if (!fx.flip || fx.flip.id !== ID) throw new Error('no flip for the selected dim');
  try { fx.flip.fn(); } catch (e) { /* drawElevAll may not finish in jsdom; the data is what counts */ }
  const st = fx.elev.dimCallout[ID];
  if (st.x !== -30 || st.y !== 4) throw new Error('flipped to ' + JSON.stringify(st));
});

check('Reset dimension positions hands the number back to the drawing', () => {
  draw({ dimCallout: { [ID]: { x: 30, y: 4 } } });
  try { window.resetDimOffsets(); } catch (e) {}
  if (fx.elev.dimCallout) throw new Error('still stored: ' + JSON.stringify(fx.elev.dimCallout));
});

check('a line the designer dragged before 20.90 keeps working the old way', () => {
  draw({ dimOffsets: { [ID]: -30 } });
  if (dimOf(ID)) throw new Error('a dragged line was turned into a leader');
});

// ── 2. extension lines break over frames ───────────────────────────────────
check('EXACT BUG: a line dragged past the big frame breaks its extension lines over it', () => {
  // shot 2: the stack's line pulled left to x = 30, past frame A (40..80).
  draw({ dimOffsets: { [ID]: -61.5 } });
  const ext = doc.querySelectorAll('#dim-layer .dim-leader');
  if (!ext.length) throw new Error('no extension lines drawn (fixture)');
  const a = framesPx().find(f => f.letter === 'A');
  Array.prototype.forEach.call(ext, s => { if (over(rectOf(s), a)) throw new Error('an extension line still runs over A: ' + JSON.stringify(rectOf(s))); });
  // ...and they still reach both the line and their own frames: two pieces per run.
  if (ext.length < 4) throw new Error('expected each run broken in two, got ' + ext.length + ' pieces');
});

check('_dimClearRuns: a frame the line only touches does not cut it', () => {
  fx.setup(wall());
  const runs = window._dimClearRuns('h', 53 * 5, 80 * 5, 103 * 5);   // y = 53 is C's top edge
  if (runs.length !== 1) throw new Error(JSON.stringify(runs));
});

// ── the hover tip ──────────────────────────────────────────────────────────
check('EXACT BUG: the hover tip is short enough not to cover the next number', () => {
  draw();
  const t = dimOf(ID).querySelector('.arch-label-new').title;
  if (t.indexOf('Tap to select this dimension') >= 0) throw new Error('old long tip: ' + t);
  if (t.length > 50) throw new Error('still ' + t.length + ' characters: ' + t);
});

const failed = results.filter(r => !r.ok);
results.forEach(r => console.log((r.ok ? 'PASS: ' : 'FAIL: ') + r.label + (r.ok ? '' : ' -- ' + r.err)));
if (failed.length) { console.log(failed.length + ' FAILURE' + (failed.length > 1 ? 'S' : '')); process.exit(1); }
console.log('ALL PASSED (' + results.length + ')');
process.exit(0);
