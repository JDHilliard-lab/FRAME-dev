// 21.08: the Guides tab, from Jordan's screenshot. "The show letters could be bigger, I can
// barely read what it says / The Leader and Dashed buttons are so wide / Typical gap 3 in, not
// sure if it works or not / leave matching gaps unlabelled ... should it be with This wall".
//   - Typical gap is the WALL's setting (typGapIn / typGapHide): it is built in This wall
//     (_elevWallGuidesSync), not in Layout Guides, Dimensions.
//   - Its empty box says none (a grey 3 read as a set value) and a line says what it is doing.
//   - Tight gaps is sized to its words; the switch label uses the panel face at a readable size.
const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
(async () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  const htmlSrc = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, '..', 'style.css'), 'utf8');
  const dom = new JSDOM(htmlSrc, { url: 'https://example.com/', pretendToBeVisual: true, runScripts: 'outside-only' });
  const { window } = dom;
  window.HTMLCanvasElement.prototype.getContext = () => null;
  window.fetch = () => Promise.reject(new Error('no network in test'));
  global.window = window; global.document = window.document; global.navigator = window.navigator;
  window.__css = css; window.__html = htmlSrc;
  const testBlock = `
    window.__testResults = [];
    const __check = (label, fn) => { try { fn(); window.__testResults.push({ label, ok: true }); } catch (e) { window.__testResults.push({ label, ok: false, err: e.message }); } };
    window.__run = (async () => {
      _autosaveToldUser = true; scheduleAutosave = () => {}; pushHistory = () => {}; drawElevAll = () => {};
      const $ = (id) => document.getElementById(id);
      elevations.length = 0; elevations.push({ id: 'w1', name: 'LOBBY', width: 144, height: 108, frames: [] });
      currentElevIndex = 0; elevFrames = elevations[0].frames; elevUnit = 'in';
      _elevWallGuidesSync();
      __check('EXACT BUG: Typical gap sits in This wall, not in Layout Guides', () => {
        const row = $('typGapRow');
        if (!row) throw new Error('no typical gap row');
        if (!row.closest('#elevWallGuides')) throw new Error('row is not inside This wall');
        const dims = document.querySelector('details.lg-group');
        if (dims && dims.querySelector('#typGapInput')) throw new Error('still in Dimensions');
        if (window.__html.indexOf('id="typGapInput"') >= 0) throw new Error('index.html still carries a second copy');
      });
      __check('EXACT BUG: an empty typical gap says none, not a grey 3', () => {
        delete elevations[0].typGapIn; _elevWallGuidesSync();
        if ($('typGapInput').value !== '') throw new Error('value ' + $('typGapInput').value);
        if ($('typGapInput').placeholder !== 'none') throw new Error('placeholder ' + $('typGapInput').placeholder);
        if (!$('typGapHide').disabled) throw new Error('tick box live with no gap');
      });
      __check('a line under it says what it is doing, for each state', () => {
        const n0 = $('typGapNote').textContent;
        setTypGap('3'); _syncTypGapRow();
        const n1 = $('typGapNote').textContent;
        setTypGapHide(true); _syncTypGapRow();
        const n2 = $('typGapNote').textContent;
        if (!n0 || !n1 || !n2) throw new Error('empty note: ' + [n0, n1, n2].join(' | '));
        if (n1.indexOf('3') < 0 || n1.indexOf('page note') < 0) throw new Error('set: ' + n1);
        if (n2.indexOf('no number') < 0) throw new Error('hidden: ' + n2);
        if (new Set([n0, n1, n2]).size !== 3) throw new Error('states read the same');
      });
      __check('the wall setting still does what it did: a 3 in gap is skipped only while ticked', () => {
        if (!_typGapSkips(3)) throw new Error('3 in gap not skipped');
        if (_typGapSkips(6)) throw new Error('6 in gap skipped');
        setTypGapHide(false); if (_typGapSkips(3)) throw new Error('skipped while unticked');
      });
      __check('an EGD wall still gets the row (the early return appends it too)', () => {
        const S = window.__src; const a = S.indexOf('function _elevWallGuidesSync'); const b = S.indexOf('\\nfunction ', a + 10);
        const body = S.slice(a, b);
        if (body.split('typHtml').length - 1 < 3) throw new Error('typHtml not appended at both exits');
      });
      __check('Tight gaps is sized to its words, not a bar across the panel', () => {
        const C = window.__css;
        if (C.indexOf('.lg-mode-row .frame-tabs { flex: 1; min-width: 140px; }') >= 0) throw new Error('still stretched');
        if (C.indexOf('.lg-mode-row .frame-tabs { flex: none;') < 0) throw new Error('not sized to content');
      });
      __check('the switch label uses the panel face at a readable size', () => {
        const C = window.__css; const i = C.indexOf('.lg-switch-lbl {'); const rule = C.slice(i, C.indexOf('}', i));
        if (rule.indexOf('var(--ui-font)') < 0) throw new Error('inherits the condensed heading face: ' + rule);
        if (rule.indexOf('--fs-55') >= 0) throw new Error('still tiny');
      });
    })();`;
  window.__src = src;
  const quiet = console.error, qw = console.warn; console.error = () => {}; console.warn = () => {};
  try { window.eval(src + '\n' + testBlock); await window.__run; await new Promise(r => setTimeout(r, 20)); } catch (e) { console.error = quiet; console.error('LOAD/RUN FAILED:', e.message); process.exit(1); }
  console.error = quiet; console.warn = qw;
  const all = window.__testResults || [];
  const bad = all.filter(r => !r.ok);
  all.forEach(r => console.log((r.ok ? 'OK:  ' : 'FAIL:') + ' ' + r.label + (r.ok ? '' : ' -> ' + r.err)));
  console.log('\n--- Summary ---');
  console.log(bad.length ? bad.length + ' FAILURES' : 'ALL PASSED (' + all.length + ')');
  process.exit(bad.length ? 1 : 0);
})();
