// 21.22: "shorten the install guide and catalogue spec panels" (Jordan: go ahead with the panels
// that still scroll). Measured at 1900x930 in Chrome against 777px of room: the install page panel
// was 908, a catalogue placement (breaker) page 1001, a catalogue spec page 849; now 738, 756 and
// 776. Nothing is removed: labels share a line with their control, Show on this page folds like
// Installation notes, a breaker page stops repeating the spec page's Long wall and Share a page,
// and two-line explanations ride their ?. jsdom has no layout, so these pin the structure.
const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
(async () => {
  const root = path.join(__dirname, '..');
  const src = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  const htmlSrc = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const dom = new JSDOM(htmlSrc, { url: 'https://example.com/', pretendToBeVisual: true, runScripts: 'outside-only' });
  const { window } = dom;
  window.HTMLCanvasElement.prototype.getContext = () => null;
  window.fetch = () => Promise.reject(new Error('no network in test'));
  window.HTMLElement.prototype.scrollIntoView = function () {};
  global.window = window; global.document = window.document; global.navigator = window.navigator;
  window.__SRC = src;
  const testBlock = `
    window.__testResults = [];
    const __check = (label, fn) => { try { fn(); window.__testResults.push({ label, ok: true }); } catch (e) { window.__testResults.push({ label, ok: false, err: e.message }); } };
    _autosaveToldUser = true; scheduleAutosave = () => {}; pushHistory = () => {};
    _igPanelRedraw = () => {};
    _elevGuideVis = () => { const o = {}; IG_PAGE_HIDE.forEach(h => { o[h[0]] = true; }); return o; };
    const seed = () => {
      elevUnit = 'in'; dashUnit = 'in';
      const a = { id: 'ART.1', letter: 'A', product: 'Framed Art', x: 30, y: 40, w: 24, h: 30, active: true, dimTo: [] };
      const b = { id: 'ART.2', letter: 'B', product: 'Framed Art', x: 80, y: 40, w: 24, h: 30, active: true, dimTo: [] };
      elevations = [{ id: 'w', name: 'LOBBY', wallW: 144, wallH: 108, frames: [a, b] }];
      currentElevIndex = 0; elevFrames = elevations[0].frames;
      editorialContent.specTemplate = 'installGuide';
      return _deckPageList().find(d => d._install);
    };
    const panel = () => { const desc = seed(); const box = document.createElement('div'); _dsInstallGuideControls(box, desc, {}); return box; };
    const S = window.__SRC;

    __check('EXACT ASK: Show on this page is one folded line saying how many are off, not seven open ticks', () => {
      _igShowOpen = false;
      const box = panel();
      const f = box.querySelector('#igShowFold');
      if (!f || f.tagName !== 'DETAILS') throw new Error('no fold');
      if (f.open) throw new Error('opens on every page');
      if (box.querySelector('#igShowCount').textContent !== 'all') throw new Error('chip: ' + box.querySelector('#igShowCount').textContent);
      if (!f.querySelector('[data-ig-hide]')) throw new Error('the ticks are not inside it');
      if (f.querySelectorAll('[data-ig-hide]').length !== box.querySelectorAll('[data-ig-hide]').length) throw new Error('a tick sits outside the fold');
    });
    __check('the chip counts what is off, and the fold stays open once opened (for the session)', () => {
      const desc = seed();
      setIgPageHide(desc._ovKey, IG_PAGE_HIDE[0][0], true);
      _igShowOpen = true;
      const box = document.createElement('div'); _dsInstallGuideControls(box, desc, {});
      if (box.querySelector('#igShowCount').textContent !== '1 off') throw new Error(box.querySelector('#igShowCount').textContent);
      if (!box.querySelector('#igShowFold').open) throw new Error('closed again');
      setIgPageHide(desc._ovKey, IG_PAGE_HIDE[0][0], false); _igShowOpen = false;
    });
    __check('EXACT ASK: a slider is one line: label, track and value share a row', () => {
      const box = panel();
      const rows = Array.from(box.querySelectorAll('.ig-slider-row'));
      if (rows.length < 1) throw new Error('no slider rows');
      const num = rows.find(r => r.textContent.indexOf('Number size') >= 0);
      if (!num) throw new Error('Number size is not a one-line row');
      if (!num.querySelector('input[type=range]')) throw new Error('its track is on another line');
      if (!num.querySelector('.ig-slider-lbl')) throw new Error('no fixed-width label, so the tracks would not line up');
    });
    __check('Detail pages and Close-up pages put their control on the label line', () => {
      const box = panel();
      const dt = box.querySelector('#igDetailToggle'), ca = box.querySelector('#igCloseAdd');
      if (!dt || !ca) throw new Error('a control is gone');
      const dRow = dt.closest('label').parentNode, cRow = ca.parentNode;
      if (dRow.textContent.indexOf('Detail pages') !== 0) throw new Error('Detail pages tick is on its own line: ' + dRow.textContent);
      if (cRow.textContent.indexOf('Close-up pages') !== 0) throw new Error('Close-up add is on its own line: ' + cRow.textContent);
    });
    __check('EXACT ASK: a breaker page gets only its own part of This piece (no Long wall, no Share a page)', () => {
      const a = S.indexOf('const _perPiecePanel = '), b = S.indexOf('if (isInstallGlobal) {', a);
      const seg = S.slice(a, b);
      if (seg.indexOf('(desc._install && !desc._manual) ? { label: true, breaker: true } : undefined') < 0) throw new Error('the breaker head still draws every part');
    });
    __check('the breaker heading that repeated the switch is gone; its words are on the section ?', () => {
      const a = S.indexOf('if (desc._install && !desc._manual) {'), b = S.indexOf('_dsOptionsInto(t, desc);', a);
      const seg = S.slice(a, b);
      if (seg.indexOf("createTextNode('Elevation breaker')") >= 0) throw new Error('the heading is back');
      if (seg.indexOf("'Breaker page', 'installguide', true,") < 0)   /* renamed in 21.38 */ throw new Error('its explanation was lost rather than moved');
    });
    __check('Text boxes: the placeholder sentence rides the ?, not two lines under the buttons', () => {
      dashProjectData = [{ id: 'ART.1', product: 'Framed Art', extW: 24, extH: 30 }];
      editorialContent.specTemplate = 'setLegend';
      const desc = _deckPageList().find(d => d.kind === 'spec' && !d._install);
      if (!desc) throw new Error('no spec page');
      const t = document.createElement('div');
      _dsPieceTextInto(t, desc);
      const dots = Array.from(t.querySelectorAll('.help-dot'));
      if (!dots.some(d => d.title.indexOf('placeholder') >= 0)) throw new Error('the sentence was lost');
      const visible = t.textContent.replace(/\\?/g, '');
      if (visible.indexOf('placeholder') >= 0) throw new Error('still printed under the buttons');
      if (!t.querySelector('[data-piece-text="note"]')) throw new Error('the buttons are gone');
    });
    __check('Applies to sits on its buttons line on a spec page; an options sheet keeps its longer names below', () => {
      const a = S.indexOf("sl.textContent = 'APPLIES TO';"), b = S.indexOf('Follow the deck again', a);
      const seg = S.slice(a, b);
      if (seg.indexOf("if (!sheet) {") < 0 || seg.indexOf('ds-scope-inline') < 0) throw new Error('not inline');
    });
  `;
  const quiet = console.error; console.error = () => {};
  try { window.eval(src + '\n' + testBlock); await new Promise(r => setTimeout(r, 20)); } catch (e) { console.error = quiet; console.error('LOAD/RUN FAILED:', e.message); process.exit(1); }
  console.error = quiet;
  const all = window.__testResults || [];
  let fail = 0;
  all.forEach(r => { if (r.ok) console.log('OK:   ' + r.label); else { fail++; console.log('FAIL: ' + r.label + ' -> ' + r.err); } });
  console.log('\n--- Summary ---');
  console.log(fail ? fail + ' FAILURES' : 'ALL PASSED (' + all.length + ')');
  process.exit(fail || !all.length ? 1 : 0);
})();
