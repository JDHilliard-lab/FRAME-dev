// 20.98: THE PAGE RE-FITS WHEN ITS SPACE CHANGES. "I just hit Done and it jumps back to Deck
// Studio and the page is small, but goes back to normal when I hit the eye preview button"
// (Jordan). _dsRenderCenter falls back to a 760px page when #dsCenter measures nothing; a
// render that lands while the deck is hidden or mid-switch kept that size, because only a
// WINDOW resize re-fitted the page. Now the centre is watched (ResizeObserver) and Done
// checks once more: a page that is not the size the centre holds is drawn again.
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
  window.__src = src;
  const testBlock = `
    window.__testResults = [];
    const __check = (label, fn) => { try { fn(); window.__testResults.push({ label, ok: true }); } catch (e) { window.__testResults.push({ label, ok: false, err: e.message }); } };
    _autosaveToldUser = true; scheduleAutosave = () => {}; pushHistory = () => {};
    const c = document.getElementById('dsCenter');
    let size = [0, 0];
    Object.defineProperty(c, 'clientWidth', { configurable: true, get: () => size[0] });
    Object.defineProperty(c, 'clientHeight', { configurable: true, get: () => size[1] });
    _dsIsOpen = () => true; _dsActiveTab = 'pages';
    let renders = 0;
    const page = (w) => { c.innerHTML = ''; const p = document.createElement('div'); p.style.width = w + 'px'; c.appendChild(p); };
    _dsRenderCenter = () => { renders++; page(c.clientWidth >= 248 ? _dsCenterFitW(c.clientWidth, c.clientHeight) : 760); };

    __check('EXACT BUG: a page drawn while the deck was hidden is redrawn at full size once it shows', () => {
      size = [0, 0]; _dsRenderCenter();                      // hidden: the 760 fallback
      if (c.firstChild.style.width !== '760px') throw new Error('setup: ' + c.firstChild.style.width);
      size = [1036, 783]; renders = 0;
      if (!_dsCenterRefit()) throw new Error('did not redraw');
      if (c.firstChild.style.width !== '988px') throw new Error('still ' + c.firstChild.style.width);
    });
    __check('a page already the right size is left alone (no redraw loop)', () => {
      renders = 0;
      if (_dsCenterRefit() || renders) throw new Error('redrew a page that fits');
    });
    __check('still hidden: wait, do not redraw at the fallback again', () => {
      page(760); size = [0, 0]; renders = 0;
      if (_dsCenterRefit() || renders) throw new Error('redrew while hidden');
    });
    __check('never redraws under a cursor in a text box on the page', () => {
      page(760); size = [1036, 783]; renders = 0;
      const ed = document.createElement('div'); ed.setAttribute('contenteditable', 'true'); ed.tabIndex = 0; c.firstChild.appendChild(ed); ed.focus();
      const was = document.activeElement === ed;
      if (was && (_dsCenterRefit() || renders)) throw new Error('redrew while typing');
      ed.blur();
    });
    __check('21.00 NO FLASH: a redraw of the same page holds its picture until the new render is ready', () => {
      const S = window.__src;
      const i = S.indexOf('function _dsRenderCenter() {');
      const body = S.slice(i, S.indexOf('function _dsRenderCenterFloorplan', i));
      const clear = body.indexOf("c.innerHTML = '';");
      const grab = body.indexOf('_dsCenterPrevPic = ');
      if (grab < 0 || grab > clear) throw new Error('the picture on screen is not kept before the centre is cleared');
      if (body.indexOf("page.setAttribute('data-ds-key', _pk)") < 0) throw new Error('pages are not tagged with their key, so the same page cannot be recognised');
      if (body.indexOf('_dsCenterPrevPic.key === _pk') < 0) throw new Error('the kept picture is not used as the placeholder');
      if (body.indexOf('if (!_done && specBase.firstChild && (_dsPreviewQueued || _dsPreviewTimer || _elevPrimeActive))') < 0) throw new Error('an incomplete render can still replace the picture while a build is queued');
    });
    __check('the centre is watched, and Done checks once the deck is back', () => {
      const S = window.__src;
      if (S.indexOf('new ResizeObserver(') < 0 || S.indexOf('_dsCenterRefit()') < 0) throw new Error('no watcher on the centre');
      const i = S.indexOf('function _takeReturnTrip() {');
      if (S.slice(i, S.indexOf('function _syncReturnBars', i)).indexOf('_dsCenterRefit()') < 0) throw new Error('Done does not re-fit');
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
