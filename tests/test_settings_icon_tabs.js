// 20.96: SETTINGS TABS ARE ICONS. "for the settings can we change units, Frame effects,
// elevations, display into icons instead" (Jordan). Each tab is an icon only; its name stays
// as the accessible name and the start of the tooltip, so it is still findable and readable.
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
    openAppSettings('units');
    const tabs = Array.from(document.querySelectorAll('#appSettingsTabs [data-settings-tab]'));
    __check('EXACT ASK: the four Settings tabs are icons, with only their name under them (21.20)', () => {
      if (tabs.length !== 4) throw new Error(tabs.length + ' tabs');
      tabs.forEach(b => {
        if (!b.querySelector('svg.svg-icon')) throw new Error(b.getAttribute('data-settings-tab') + ' has no icon');
        // 21.20: the name now sits UNDER the icon in a caption ("maybe we need text under the icons", Jordan);
        // no other words on the tab.
        const cap = b.querySelector('.tab-cap');
        if (!cap || b.textContent.trim() !== cap.textContent.trim() || cap.textContent.trim() !== b.getAttribute('aria-label')) throw new Error(b.getAttribute('data-settings-tab') + ' reads ' + b.textContent);
      });
    });
    __check('each icon keeps its name as the accessible name and the tooltip', () => {
      const names = tabs.map(b => b.getAttribute('aria-label'));
      if (names.join() !== 'Units,Frame effects,Elevations,Display') throw new Error(names.join());
      tabs.forEach(b => { if (b.title.indexOf(b.getAttribute('aria-label') + ': ') !== 0) throw new Error('tooltip ' + b.title); });
    });
    __check('the icons still switch tabs', () => {
      tabs[3].onclick();
      const a = document.querySelectorAll('#appSettingsTabs .frame-tab.active');
      if (a.length !== 1 || a[0].getAttribute('data-settings-tab') !== 'display') throw new Error('display not lit');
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
