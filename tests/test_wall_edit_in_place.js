// 20.92: EDIT A WALL WHERE YOU SEE IT.
//
// Asked (Sally, then Jordan): "say you're in Deck Studio and you want to update the elevations
// in the presentation. You have to jump back to the Elevations tab, move stuff around, what
// if everything was selectable and if you hit edit it ... zooms out to the user so you can
// start making your edits?" Figma, SketchUp and Blender all go in with a double-click and out
// with Done. Here:
//   - the big drawing on a breaker / install page records its rect; DOUBLE-click on an empty
//     part of it opens that wall (a click still selects, deselects and draws)
//   - the small elevation thumbnails on spec / group pages open it on a click, as before
//   - opening it is focus mode: the view tabs and wall list step back, a Done bar names the
//     wall and the page, and Done lands back on THAT page
//   - leaving any other way (a view tab, the old Back bar) ends focus mode
//   - the big drawing is never a link in the PDF
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');
const root = path.join(__dirname, '..');
const APP = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const CSS = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
const NL = String.fromCharCode(10);
const results = [];
const check = (label, fn) => { try { fn(); results.push({ label, ok: true }); } catch (e) { results.push({ label, ok: false, err: e.message + (process.env.DBG ? e.stack : '') }); } };

const dom = new JSDOM(fs.readFileSync(path.join(root, 'index.html'), 'utf8'),
  { url: 'https://example.com/', pretendToBeVisual: true, runScripts: 'outside-only' });
const { window } = dom;
window.HTMLCanvasElement.prototype.getContext = () => null;
window.fetch = () => Promise.reject(new Error('no network in test'));
global.window = window; global.document = window.document; global.navigator = window.navigator;
const quiet = console.error; console.error = () => {};
window.eval(APP + NL + [
  '_autosaveToldUser = true; pushHistory = function () {}; drawElevAll = function () {};',
  'window.__went = [];',
  'switchView = (function (real) { return function (v, i) { window.__went.push(v + ":" + (i || 0)); if (v !== "elevation") { try { _focusEditEnd(true); } catch (e) {} } currentView = v; if (v === "elevation") currentElevIndex = i || 0; }; })(switchView);',
  '_dsRefresh = function () {}; window.__restored = null; _dsRestoreSel = function (k) { window.__restored = k; };',
  'window.__fx = {',
  '  set els(v) { elevations = v; }, get ret() { return _viewReturn; }, ret0() { _viewReturn = null; },',
  '  rects: _specPlanRects, backlinks: _dsPlanBacklinks, pageKey: _deckPageKey, add: _specPlanRectAdd, link: _linkSpecPlanRects,',
  '  get view() { return currentView; }, set view(v) { currentView = v; },',
  '};',
].join(NL));
console.error = quiet;
const fx = window.__fx;
const doc = window.document;
const root_ = doc.documentElement;

const desc = { kind: 'spec', _install: true, title: 'Lobby breaker', row: { id: 'ART.1A' }, members: [{ id: 'ART.1A' }] };
const setup = (rects) => {
  fx.els = [{ id: 'eA', name: 'Corridor', frames: [] }, { id: 'eB', name: 'Lobby', frames: [] }];
  fx.ret0(); window.__went.length = 0; window.__restored = null; fx.view = 'deck';
  root_.classList.remove('focus-edit');
  const b = doc.getElementById('focusEditBar'); if (b) b.remove();
  fx.rects[fx.pageKey(desc)] = rects;
  const page = doc.createElement('div'); page.innerHTML = '<img>';
  doc.body.appendChild(page);
  fx.backlinks(page, desc);
  return page;
};
const BIG = { x: 300, y: 120, w: 560, h: 360, level: 0, kind: 'elev', elevId: 'eB', big: true, noLink: true };
const SMALL = { x: 140, y: 400, w: 150, h: 100, level: 0, kind: 'elev', elevId: 'eB' };

check('EXACT ASK: breaker and install pages record their main drawing as the wall to edit', () => {
  const n = APP.split("_specPlanRectAdd(doc, ex, ey, ew, eh, 0, elev, { big: true, noLink: true })").length - 1;
  if (n !== 3) throw new Error(n + ' of the 3 drawing branches record it');
});

check('the recorder keeps big and noLink', () => {
  const d = { _planRects: [] };
  fx.add(d, 1, 2, 3, 4, 0, { id: 'eB' }, { big: true, noLink: true });
  const q = d._planRects[0];
  if (!q || !q.big || !q.noLink || q.kind !== 'elev' || q.elevId !== 'eB') throw new Error(JSON.stringify(q));
});

check('the big drawing is never a link in the PDF', () => {
  const links = [];
  const d = { _planKey: 'k', _planRects: [BIG, { x: 1, y: 1, w: 5, h: 5, level: 0 }], link: (x, y, w, h) => links.push([x, y, w, h]) };
  fx.link(d, 'k', { 0: 3 }, 2);
  if (links.length !== 1 || links[0][0] !== 1) throw new Error('links: ' + JSON.stringify(links));
});

check('a click on the big drawing passes through: no jump, nothing swallowed', () => {
  const page = setup([BIG]);
  const lk = page.querySelector('.ds-wall-edit');
  if (!lk) throw new Error('no edit area on the big drawing');
  let reached = false;
  page.addEventListener('mousedown', () => { reached = true; });
  lk.dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true }));
  lk.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  if (!reached) throw new Error('the press was swallowed: drawing tools and deselect would break');
  if (window.__went.length) throw new Error('a single click jumped: ' + window.__went.join());
});

check('EXACT ASK: double-click opens that wall in focus mode, with Done naming the wall and the page', () => {
  const page = setup([BIG]);
  page.querySelector('.ds-wall-edit').dispatchEvent(new window.MouseEvent('dblclick', { bubbles: true }));
  if (window.__went.join() !== 'elevation:1') throw new Error('went ' + window.__went.join());
  if (!root_.classList.contains('focus-edit')) throw new Error('not in focus mode');
  const bar = doc.getElementById('focusEditBar');
  if (!bar) throw new Error('no Done bar');
  if (bar.textContent.indexOf('Lobby') < 0 || bar.textContent.indexOf('Lobby breaker') < 0) throw new Error('bar reads: ' + bar.textContent);
  const r = fx.ret;
  if (!r || r.view !== 'deck' || r.key !== fx.pageKey(desc)) throw new Error('no way back to the page: ' + JSON.stringify(r));
});

check('Done goes back to the same page and ends focus mode', () => {
  const page = setup([BIG]);
  page.querySelector('.ds-wall-edit').dispatchEvent(new window.MouseEvent('dblclick', { bubbles: true }));
  doc.getElementById('focusEditDone').onclick();
  if (root_.classList.contains('focus-edit')) throw new Error('still in focus mode');
  if (doc.getElementById('focusEditBar')) throw new Error('Done bar left behind');
  if (window.__went[window.__went.length - 1] !== 'deck:0') throw new Error('went ' + window.__went.join());
  if (window.__restored !== fx.pageKey(desc)) throw new Error('landed on ' + window.__restored);
});

check('leaving by a view tab ends focus mode without a trip back', () => {
  const page = setup([BIG]);
  page.querySelector('.ds-wall-edit').dispatchEvent(new window.MouseEvent('dblclick', { bubbles: true }));
  window.switchView('dashboard');
  if (root_.classList.contains('focus-edit') || doc.getElementById('focusEditBar')) throw new Error('focus mode survived leaving');
  if (window.__restored) throw new Error('took the trip back anyway');
});

check('a small elevation thumbnail opens its wall in focus mode on a click', () => {
  const page = setup([SMALL]);
  const lk = page.querySelector('.ds-plan-backlink');
  if (lk.classList.contains('ds-wall-edit')) throw new Error('a thumbnail was treated as the big drawing');
  if (lk.textContent.indexOf('Edit elevation') < 0) throw new Error('label: ' + lk.textContent);
  lk.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  if (window.__went.join() !== 'elevation:1' || !root_.classList.contains('focus-edit')) throw new Error('went ' + window.__went.join());
});

check('focus mode steps the view tabs and wall list back', () => {
  if (CSS.indexOf('html.focus-edit .nav-tabs-fixed') < 0) throw new Error('view tabs stay live');
  if (CSS.indexOf('html.focus-edit #elev-wall-rail') < 0) throw new Error('wall list stays');
});

const failed = results.filter(r => !r.ok);
results.forEach(r => console.log((r.ok ? 'PASS: ' : 'FAIL: ') + r.label + (r.ok ? '' : ' -- ' + r.err)));
if (failed.length) { console.log(failed.length + ' FAILURE' + (failed.length > 1 ? 'S' : '')); process.exit(1); }
console.log('ALL PASSED (' + results.length + ')');
process.exit(0);
