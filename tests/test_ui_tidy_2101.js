// 21.01: THE UI TIDY ("update everything 1-5 and your two small ones", Jordan):
//   1. The breaker / spec page panel stops carrying the deck: Per piece / Group A/B/C /
//      Install guide moved to the Project tab (one line with Change on the page panel);
//      one "Apply changes to" (the notes section had a second), reading "All breaker pages"
//      on a breaker; Installation notes fold to one line saying how many are on.
//   2. Tick boxes in Deck Studio's panel read as sentences, not clipped capitals; Show on
//      this page is one column.
//   3. A frame row in the Elevation panel shows letter, code and switch; its six action
//      icons come up on hover (always shown on touch).
//   4. The next step sits in the header, not over the deck page.
//   5. Typical gaps can go unlabelled: gaps matching the wall's typical gap are not
//      dimensioned; the page note says it once.
//   + The right panel's tabs say Page / Templates / Layers; the views are Deck / Items / Walls
//     (pinned in test_deck_tab_icons and test_deck_view).
const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
(async () => {
  const root = path.join(__dirname, '..');
  const src = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  const htmlSrc = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
  const dom = new JSDOM(htmlSrc, { url: 'https://example.com/', pretendToBeVisual: true, runScripts: 'outside-only' });
  const { window } = dom;
  window.HTMLCanvasElement.prototype.getContext = () => null;
  window.fetch = () => Promise.reject(new Error('no network in test'));
  global.window = window; global.document = window.document; global.navigator = window.navigator;
  window.__css = css; window.__src = src;
  const testBlock = `
    window.__testResults = [];
    const __check = (label, fn) => { try { fn(); window.__testResults.push({ label, ok: true }); } catch (e) { window.__testResults.push({ label, ok: false, err: e.message }); } };
    _autosaveToldUser = true; scheduleAutosave = () => {}; pushHistory = () => {};
    const $ = (id) => document.getElementById(id);
    const KEY = 'elevgrp:ART.2';
    const seed = (notes) => {
      elevations = [{ id: 'w1', name: 'LOBBY', wallW: 144, wallH: 108, frames: [{ id: 'ART.2A', letter: 'A', x: 40, y: 40, w: 20, h: 26, active: true, dimTo: [] }] }];
      currentElevIndex = 0; elevFrames = elevations[0].frames;
      dashProjectData = [{ id: 'ART.2A', location: 'LOBBY', level: 0, extW: 20, extH: 26 }];
      editorialContent.installGuide = {};
      editorialContent.installNotes = { keys: notes || {}, list: [], edits: {} };
    };
    const _rc = _dsRenderCenter, _rt = _dsRenderTools;
    _dsRenderCenter = () => {}; _dsElevGuidesInto = () => {}; _dsPageElevIdx = () => 0; _dsQueuePreview = () => {};
    const panel = () => { const b = document.createElement('div'); document.body.appendChild(b);
      _dsInstallGuideControls(b, { kind: 'spec', _install: true, _groupKey: 'ART.2', _ovKey: KEY, title: 'ART.2ABC' }, { variants: 'breaker' }); return b; };

    __check('EXACT ASK 1: the deck spec layout is on the Project tab, and the page panel says it in one line', () => {
      const bar = $('dsPresetBar') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'dsPresetBar' }));
      _dsRenderPresetBar();
      const row = $('dsDeckModeRow');
      if (!row || !bar.contains(row)) throw new Error('no Per piece / Group / Install guide on the Project tab');
      if (Array.from(row.querySelectorAll('button')).map(b => b.textContent).join() !== 'Per piece,Group A/B/C,Install guide') throw new Error('buttons: ' + row.textContent);
      const head = document.createElement('div'); _dsDeckModeLine(head);
      if (head.textContent.indexOf('Whole deck: Per piece') !== 0) throw new Error('line reads ' + head.textContent);
      if (!head.querySelector('#dsDeckModeGo')) throw new Error('no Change link');
      const S = window.__src, i = S.indexOf("if (desc.kind === 'spec') {\\n        const globalTpl");
      if (S.slice(i, S.indexOf('_dsUnitPagesInto(head, desc)', i)).indexOf("mkMode(") >= 0) throw new Error('the page panel still builds the mode buttons');
    });
    __check('EXACT ASK 1: one Apply changes to, saying breaker pages on a breaker', () => {
      seed({ verify: true });
      const p = panel();
      const labels = Array.from(p.querySelectorAll('button')).map(b => b.textContent);
      // 21.35: shortened to fit one line beside Applies to (All breaker pages wrapped).
      if (labels.indexOf('All breakers') < 0) throw new Error('still says install pages: ' + labels.join('|'));
      if (labels.filter(t => t === 'This page').length !== 1) throw new Error(labels.filter(t => t === 'This page').length + ' This page buttons');
      if (labels.indexOf('All pages') >= 0) throw new Error('the notes section kept its own scope row');
      p.remove();
    });
    __check('the note sliders follow the panel scope', () => {
      seed({ verify: true });
      const p = panel();
      Array.from(p.querySelectorAll('button')).find(b => b.textContent === 'This page').click();
      const side = Array.from(p.querySelectorAll('button')).find(b => b.textContent === 'Right');
      if (!side) throw new Error('no Side: Right control');
      side.onclick();
      const g = editorialContent.installGuide;
      if (!(g.perPage && g.perPage[KEY] && g.perPage[KEY].noteSide === 'right') || g.breakerNoteSide) throw new Error(JSON.stringify(g));
      p.remove(); _igPanelScope[KEY] = 'all';
    });
    __check('EXACT ASK 1: Installation notes fold to one line that says how many are on', () => {
      seed({ verify: true, level: true });
      _igNotesOpen = false;
      const p = panel();
      const f = p.querySelector('#igNotesFold');
      if (!f || f.tagName !== 'DETAILS' || f.open) throw new Error('not a closed fold');
      if ($('igNotesCount').textContent !== '2 on') throw new Error('count: ' + $('igNotesCount').textContent);
      if (!f.querySelector('input[type=checkbox]')) throw new Error('the notes are not inside the fold');
      p.remove();
      seed({}); const p2 = panel();
      if (p2.querySelector('#igNotesCount').textContent !== 'none') throw new Error('empty count: ' + p2.querySelector('#igNotesCount').textContent);
      p2.remove();
    });
    __check('EXACT ASK 2: tick boxes in the panel are sentences that wrap; Show on this page is one column', () => {
      const c = window.__css;
      const i = c.indexOf('#dsTools label:has(> input[type="checkbox"])');
      if (i < 0) throw new Error('no rule for tick-box labels');
      const rule = c.slice(i, c.indexOf('}', i));
      ['text-transform: none', 'white-space: normal', 'overflow: visible'].forEach(k => { if (rule.indexOf(k) < 0) throw new Error('missing ' + k); });
      if (window.__src.indexOf("grid.style.cssText = 'display:grid; grid-template-columns:1fr; gap:3px;") < 0) throw new Error('Show on this page is not one column');
    });
    // CHANGED 21.39: "I like seeing the icons better" (Jordan): the icons always show, and Wall Align
    // and Edge are gone, so four action columns and no hover rule.
    __check('EXACT ASK 3: a frame row keeps its switch; its four actions always show', () => {
      seed({});
      elevFrames = elevations[0].frames;
      initElevControls();
      const row = document.querySelector('#frame-controls .compact-frame-item');
      if (!row) throw new Error('no row');
      const acts = row.querySelectorAll('.frame-col-act');
      if (acts.length !== 4) throw new Error(acts.length + ' action columns');
      if (row.querySelector('.pill-toggle').closest('.frame-col-act')) throw new Error('the show switch is hidden too');
      if (row.querySelector('.frame-item-id').closest('.frame-col-act')) throw new Error('the code is hidden too');
      const c = window.__css;
      if (c.indexOf('.compact-frame-item:hover .frame-col-act') >= 0 || c.indexOf('.frame-col-act { opacity: 0') >= 0) throw new Error('the icons still hide until hover');
    });
    __check('EXACT ASK 4: the next step sits in the header, not over the page', () => {
      _nextStepDismissed = false;
      const old = $('nextStep'); if (old) old.remove();
      _nextStepNow = () => ({ key: 'walls', n: 2, text: '6 pieces are not on a wall yet.' });
      _syncNextStep();
      const bar = $('nextStep');
      if (!bar) throw new Error('no bar');
      if (bar.parentNode !== $('nextStepHost') || !bar.closest('.app-top-nav')) throw new Error('not in the header');
    });
    __check('EXACT ASK 5: gaps matching the typical gap go unlabelled; a different gap keeps its number', () => {
      const F = (letter, x, y, w, h, dimTo) => ({ letter, x, y, w, h, active: true, dimTo: dimTo || [] });
      elevations = [{ id: 'w1', name: 'W', wallW: 144, wallH: 108, dimOffsets: {}, frames: [F('A', 20, 40, 20, 20, ['B']), F('B', 43, 40, 20, 20, ['C']), F('C', 69, 40, 20, 20)] }];
      currentElevIndex = 0; elevFrames = elevations[0].frames; elevUnit = 'in'; elevResolvedWallW = 144; elevResolvedWallH = 108; elevScale = 5;
      const ids = () => Array.from(document.querySelectorAll('#dim-layer .arch-dim')).length;
      drawElevTargetedSpacing();
      if (ids() !== 2) throw new Error('setup: ' + ids() + ' dims');
      setTypGap('3'); setTypGapHide(true);
      drawElevTargetedSpacing();
      if (ids() !== 1) throw new Error(ids() + ' dims: the 3" gap should go, the 6" stay');
      setTypGapHide(false); drawElevTargetedSpacing();
      if (ids() !== 2) throw new Error('unticked, the gap did not come back');
    });
    __check('the Guides row reads the wall: a typical gap enables the tick box', () => {
      elevations[0].typGapIn = 3; delete elevations[0].typGapHide; _elevWallGuidesSync(); _syncTypGapRow();   // 21.08: the row lives in This wall
      if ($('typGapInput').value !== '3' || $('typGapHide').disabled) throw new Error('row: ' + $('typGapInput').value + ' disabled ' + $('typGapHide').disabled);
      delete elevations[0].typGapIn; _syncTypGapRow();
      if (!$('typGapHide').disabled) throw new Error('enabled with no typical gap');
    });
    __check('the capture key counts the typical gap only while it changes the drawing', () => {
      const S = window.__src;
      if (S.indexOf("if (k === 'typGapIn' && !(this && this.typGapHide)) return undefined;") < 0) throw new Error('typGapIn is never or always a capture input');
    });
  `;
  const quiet = console.error; console.error = () => {};
  try { window.eval(src + '\n' + testBlock); } catch (e) { console.error = quiet; console.error('LOAD/RUN FAILED:', e.message); process.exit(1); }
  console.error = quiet;
  const all = window.__testResults || [];
  const bad = all.filter(r => !r.ok);
  all.forEach(r => console.log((r.ok ? 'OK:  ' : 'FAIL:') + ' ' + r.label + (r.ok ? '' : ' -> ' + r.err)));
  console.log('\n--- Summary ---');
  console.log(bad.length ? bad.length + ' FAILURES' : 'ALL PASSED (' + all.length + ')');
  process.exit(bad.length ? 1 : 0);
})();
