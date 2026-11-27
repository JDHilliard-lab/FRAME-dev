// 20.94: EVERYDAY FIELDS FIRST. "What needs to be seen upfront vs hitting a switch and seeing
// behind the scenes in more detail" (Jordan, after Sally's "too small and dense"). Fields a
// designer rarely touches carry data-detail="more" and wait behind ONE switch (the Frame
// Dashboard bar, or Settings > Display). Hidden, never removed: every reader still finds them.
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
  window.__css = css; window.__src = src;
  const testBlock = `
    window.__testResults = [];
    const __check = (label, fn) => { try { fn(); window.__testResults.push({ label, ok: true }); } catch (e) { window.__testResults.push({ label, ok: false, err: e.message }); } };
    _autosaveToldUser = true; scheduleAutosave = () => {}; pushHistory = () => {};
    const root = document.documentElement, $ = (id) => document.getElementById(id);
    __check('a first visit opens on the everyday fields', () => {
      if (!root.classList.contains('ui-simple')) throw new Error('every field shown');
      if ($('dashDetailToggle').textContent !== 'Show all fields') throw new Error($('dashDetailToggle').textContent);
    });
    __check('EXACT ASK: the production fields are the ones behind the switch, and stay in the page', () => {
      const tagged = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error(sel + ' is gone'); return !!el.closest('[data-detail="more"]'); };
      ['#m_qty', '#m_zone', '#fHeight', '#rabbetDepth', '#m_bleed', '#printFileDisplay', '#sec-notes'].forEach(s => { if (!tagged(s)) throw new Error(s + ' is always shown'); });
      ['#m_itemCode', '#m_product', '#m_location', '#fW', '#m_imageCode'].forEach(s => { if (tagged(s)) throw new Error(s + ' was hidden: it is an everyday field'); });
    });
    __check('the switch shows everything, remembers it, and says so', () => {
      toggleUiDetail();
      if (root.classList.contains('ui-simple')) throw new Error('still simple');
      if (localStorage.getItem('frameUiDetail') !== 'all') throw new Error('not remembered');
      if ($('dashDetailToggle').textContent !== 'Show fewer' || $('dashDetailLbl').textContent !== 'All fields') throw new Error('label not updated');
      toggleUiDetail();
      if (!root.classList.contains('ui-simple') || localStorage.getItem('frameUiDetail') !== 'simple') throw new Error('did not go back');
    });
    __check('Settings > Display carries the same switch', () => {
      openAppSettings('display');
      const cb = $('uiDetailAll');
      if (!cb) throw new Error('no switch in Display');
      cb.checked = true; cb.onchange();
      if (root.classList.contains('ui-simple')) throw new Error('Display switch did nothing');
      toggleUiDetail('simple');
    });
    __check('hiding beats the inline display the product logic writes', () => {
      if (window.__css.indexOf('html.ui-simple [data-detail="more"] { display: none !important; }') < 0) throw new Error('no !important hide: bleedSettings is shown inline by product');
    });
    __check('the This wall "Heights from" row waits behind the switch too', () => {
      if (window.__src.indexOf('<div class="ewg-row ewg-datum" data-detail="more"') < 0) throw new Error('not tagged');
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
