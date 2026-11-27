// 20.95: THE VIEW TABS ARE A SWITCHER. "Do we get rid of the tabs?" (Jordan). Not yet: with a
// wall editable from its deck page (20.92) and a piece from wherever it is selected (20.93),
// the tabs are only which job you are doing, like Blender's workspaces. So they are slimmer
// (no dividers) and a key away: Alt+1 Deck, Alt+2 Frame Dashboard, Alt+3 Elevation. Never
// while typing, in a dialog, or in wall focus mode.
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
    _autosaveToldUser = true; scheduleAutosave = () => {}; pushHistory = () => {};
    let went = [];
    switchView = (v, i) => { went.push(v + (v === 'elevation' ? ':' + i : '')); };
    document.querySelectorAll('.frame-modal').forEach(m => { m.style.display = 'none'; });
    const key = (code, opts, target) => (target || document.body).dispatchEvent(new KeyboardEvent('keydown', Object.assign({ code: code, altKey: true, bubbles: true }, opts || {})));
    __check('EXACT ASK: Alt+1, Alt+2 and Alt+3 switch to Deck, Frame Dashboard and Elevation', () => {
      went = []; currentElevIndex = 2;
      key('Digit1'); key('Digit2'); key('Digit3');
      if (went.join() !== 'deck,dashboard,elevation:2') throw new Error(went.join());
    });
    __check('not while typing, not with Ctrl or Cmd (the browser owns those), not with a dialog open', () => {
      went = [];
      const inp = document.createElement('input'); document.body.appendChild(inp);
      key('Digit1', {}, inp);
      key('Digit1', { ctrlKey: true }); key('Digit1', { metaKey: true }); key('Digit1', { altKey: false });
      const m = document.createElement('div'); m.className = 'frame-modal'; m.style.display = 'flex'; document.body.appendChild(m);
      key('Digit2');
      m.remove();
      if (went.length) throw new Error('switched: ' + went.join());
    });
    __check('not in wall focus mode: Done is the way out', () => {
      went = [];
      document.documentElement.classList.add('focus-edit');
      key('Digit1');
      document.documentElement.classList.remove('focus-edit');
      if (went.length) throw new Error('left focus mode by a key: ' + went.join());
    });
    __check('the tabs say their key, and the shortcuts list has it', () => {
      Object.keys(NAV_STEP_TIPS).forEach((k, i) => { if (NAV_STEP_TIPS[k].indexOf('(Alt+' + (i + 1) + ')') < 0) throw new Error(k + ' tooltip: ' + NAV_STEP_TIPS[k]); });
      if (document.getElementById('shortcutsModal').textContent.indexOf('Deck / Frame Dashboard / Elevation') < 0) throw new Error('not in the shortcuts list');
    });
    __check('no dividers between the tabs: one switcher', () => {
      renderNavTabs();
      if (document.querySelector('#nav-tabs-fixed .tab-divider')) throw new Error('dividers are back');
      if (document.querySelectorAll('#nav-tabs-fixed .nav-tab').length !== 3) throw new Error('not three tabs');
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
