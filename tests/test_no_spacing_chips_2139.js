// 21.39: "get rid of the row of ABCDEF letters which forms under the icons ... we have the autospace
// now" (Jordan). The per-frame spacing chips (toggleElevDimTarget) are gone; Auto space pairs frames
// and a spacing dim is removed by clicking it on the wall (hideDim), which must keep working.
const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
(async () => {
  const root = path.join(__dirname, '..');
  const src = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
  const htmlSrc = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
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
    const F = (letter, x, dimTo) => ({ id: 'ART.' + letter, letter, x, y: 40, w: 20, h: 20, active: true, dimTo: dimTo || [] });
    const seed = () => {
      elevations = [{ id: 'w1', name: 'LOBBY', wallW: 144, wallH: 108, frames: [F('A', 20, ['B']), F('B', 50, ['C']), F('C', 80)] }];
      currentElevIndex = 0; elevFrames = elevations[0].frames;
      dashProjectData = elevFrames.map(f => ({ id: f.id, extW: 20, extH: 20 }));
    };
    __check('EXACT ASK: no row of letter chips under a frame, even with spacing set', () => {
      seed(); initElevControls();
      const rows = document.querySelectorAll('#frame-controls .compact-frame-item');
      if (rows.length !== 3) throw new Error(rows.length + ' rows');
      if (document.querySelector('#frame-controls .frame-item-targets-row')) throw new Error('the chip row is still drawn');
      rows.forEach(r => { const b = Array.from(r.querySelectorAll('button')).map(x => x.textContent.trim()); if (b.some(t => /^[A-Z]$/.test(t))) throw new Error('a letter button: ' + b.join('|')); });
    });
    __check('the toggle and its CSS are gone', () => {
      if (window.__src.indexOf('function toggleElevDimTarget') >= 0) throw new Error('toggleElevDimTarget still defined');
      if (window.__css.indexOf('.frame-item-targets') >= 0) throw new Error('chip CSS left behind');
    });
    __check('Auto space still pairs neighbours', () => {
      seed(); elevFrames.forEach(f => { f.dimTo = []; });
      _autoSpacePairs(elevFrames);
      if (elevFrames[0].dimTo.join() !== 'B' || elevFrames[1].dimTo.join() !== 'C') throw new Error(JSON.stringify(elevFrames.map(f => f.dimTo)));
    });
    __check('clicking a spacing dim on the wall still removes that one pair', () => {
      seed(); hideDim('spacing-h-A-B');
      if (elevFrames[0].dimTo.length || elevFrames[1].dimTo.join() !== 'C') throw new Error(JSON.stringify(elevFrames.map(f => f.dimTo)));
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
