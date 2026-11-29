// 21.07: _dsBuildPage declared `const cv` inside its try, then read cv._rects after the
// block closed (the 21.06 rects cache), so building any page that reached that line threw
// "cv is not defined" and opened Farmhand hit an error. Runs the REAL _dsBuildPage with a
// stub renderer and checks the picture and its rects are cached.
const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
(async () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  const htmlSrc = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const dom = new JSDOM(htmlSrc, { url: 'https://example.com/', pretendToBeVisual: true, runScripts: 'outside-only' });
  const { window } = dom;
  window.HTMLCanvasElement.prototype.getContext = () => null;
  window.fetch = () => Promise.reject(new Error('no network in test'));
  global.window = window; global.document = window.document; global.navigator = window.navigator;
  const testBlock = `
    window.__testResults = [];
    const __check = (label, fn) => { try { fn(); window.__testResults.push({ label, ok: true }); } catch (e) { window.__testResults.push({ label, ok: false, err: e.message }); } };
    window.__run = (async () => {
      _autosaveToldUser = true; scheduleAutosave = () => {}; pushHistory = () => {};
      _dsRenderCenter = () => {}; _dsQueuePreview = () => {};
      renderDeckPageCanvas = async () => ({ toDataURL: () => 'data:image/jpeg;base64,BUILT', _rects: { plan: [], art: [{ id: 'x' }], slot: [] } });
      _igRenderWasComplete = () => true;
      const desc = { kind: 'card', type: 'timeline', title: 'Process / Timeline' };
      _dsPages = [desc]; _dsIndex = 0;
      let threw = null;
      try { await _dsBuildPage(true); } catch (e) { threw = String(e && e.message || e); }
      const k = _deckPageKey(desc);
      __check('EXACT BUG: building a page does not throw (cv read after its try block)', () => { if (threw) throw new Error(threw); });
      __check('the built picture is cached', () => { if (_dsBuilt[k] !== 'data:image/jpeg;base64,BUILT') throw new Error('got ' + _dsBuilt[k]); });
      __check('the rects of that render are cached with it', () => { const r = _dsBuiltRects[k]; if (!r || !r.art || r.art.length !== 1) throw new Error('got ' + JSON.stringify(r)); });
    })();`;
  const quiet = console.error; console.error = () => {};
  try { window.eval(src + '\n' + testBlock); await window.__run; await new Promise(r => setTimeout(r, 20)); } catch (e) { console.error = quiet; console.error('LOAD/RUN FAILED:', e.message); process.exit(1); }
  console.error = quiet;
  const all = window.__testResults || [];
  const bad = all.filter(r => !r.ok);
  all.forEach(r => console.log((r.ok ? 'OK:  ' : 'FAIL:') + ' ' + r.label + (r.ok ? '' : ' -> ' + r.err)));
  console.log('\n--- Summary ---');
  console.log(bad.length ? bad.length + ' FAILURES' : 'ALL PASSED (' + all.length + ')');
  process.exit(bad.length ? 1 : 0);
})();
