// 21.38: the root of "it updated here but not there". (1) An Items save REPLACED the piece object, so
// any holder of the old one (a deck page descriptor, a hotspot button) read stale data: Change frame
// worked once (21.34). It now updates the piece in place. (2) One hook after every undoable edit
// redraws the wall when the Walls view shows a wall that no longer matches what was drawn.
// NO REGEX IN THIS FILE (test-block backslashes).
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
  global.window = window; global.document = window.document; global.navigator = window.navigator;
  const testBlock = `
    window.__r = [];
    const __check = (label, fn) => { try { fn(); window.__r.push({ label, ok: true }); } catch (e) { window.__r.push({ label, ok: false, err: e.message }); } };
    window.__done = (async () => {
      _autosaveToldUser = true; scheduleAutosave = () => {};
      const W = (ms) => new Promise(r => setTimeout(r, ms));
      dashProjectData.length = 0;
      dashProjectData.push(Object.assign(_cloneData(dashDefaultData), { id: 'ART.1A', fCode: 'OLD-1', planPins: [{ x: 1 }] }));
      dashSelectedRowIndex = 0;
      try { loadDashDataIntoControls(dashProjectData[0]); } catch (e) {}
      const held = dashProjectData[0];
      document.getElementById('m_fCode').value = 'NEW-2';
      syncDashAndCalculate();
      __check('EXACT BUG: an Items save keeps the same piece object, so every holder sees the change', () => {
        if (dashProjectData[0] !== held) throw new Error('the piece was replaced');
        if (held.fCode !== 'NEW-2') throw new Error('held copy reads ' + held.fCode);
      });
      __check('fields the form does not own are kept (plan pins)', () => {
        if (!held.planPins || held.planPins.length !== 1) throw new Error('plan pins lost');
      });

      // The wall hook.
      elevations = [{ id: 'w1', name: 'LOBBY', wallW: 144, wallH: 108, frames: [{ id: 'ART.1A', letter: 'A', x: 40, y: 40, w: 20, h: 26, active: true, dimTo: [] }] }];
      currentElevIndex = 0; elevFrames = elevations[0].frames;
      const ve = document.getElementById('view-elevation'); ve.classList.add('active');
      let drew = 0; const realDraw = drawElevAll;
      drawElevAll = () => { drew++; _elevDrawnSig = _elevViewSig(); };
      drawElevAll(); drew = 0;
      elevations[0].frames[0].fCode = 'PICKED'; pushHistory(); await W(10);
      __check('EXACT ASK: an edit made elsewhere redraws the wall on screen', () => { if (drew !== 1) throw new Error('drew ' + drew); });
      drew = 0; pushHistory(); await W(10);
      __check('an edit that left the wall as drawn does not redraw it', () => { if (drew) throw new Error('redrew an unchanged wall'); });
      ve.classList.remove('active'); elevations[0].frames[0].x += 5; drew = 0; pushHistory(); await W(10);
      __check('a hidden wall is not drawn (it draws when shown)', () => { if (drew) throw new Error('drew a hidden wall'); });
      drawElevAll = realDraw;
    })();
  `;
  const quietErr = console.error; console.error = () => {};
  try { window.eval(src + '\n' + testBlock); await window.__done; } catch (e) { console.error = quietErr; console.error('LOAD FAILED:', e.message); process.exit(1); }
  console.error = quietErr;
  let fail = 0; const all = window.__r || [];
  all.forEach(r => { if (r.ok) console.log('OK:   ' + r.label); else { fail++; console.log('FAIL: ' + r.label + ' -> ' + r.err); } });
  console.log('\n--- Summary ---');
  console.log(fail ? fail + ' FAILURES' : 'ALL PASSED (' + all.length + ')');
  process.exit(fail || !all.length ? 1 : 0);
})();
