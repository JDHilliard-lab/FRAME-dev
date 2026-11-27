// 20.91: UI SIZE. "Everything is just very small and dense... the buttons need to be bigger"
// (Sally, a designer). Settings > Display picks Normal / Large / Larger, per computer. The
// chrome (header, side panels, rails, docks, dialogs) is zoomed; the wall, the deck page and
// anything that feeds an export never are, so a bigger UI cannot change a drawing or a PDF.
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
  window.localStorage.setItem('frameUiSize', 'large');   // a choice made on an earlier visit
  window.__css = css;
  const testBlock = `
    window.__testResults = [];
    const __check = (label, fn) => { try { fn(); window.__testResults.push({ label, ok: true }); } catch (e) { window.__testResults.push({ label, ok: false, err: e.message }); } };
    _autosaveToldUser = true; scheduleAutosave = () => {}; pushHistory = () => {};
    const root = document.documentElement;
    __check('a size chosen on an earlier visit is applied at load', () => {
      if (root.getAttribute('data-ui-size') !== 'large') throw new Error('attr ' + root.getAttribute('data-ui-size'));
      if (root.style.getPropertyValue('--ui-zoom') !== '1.15') throw new Error('zoom ' + root.style.getPropertyValue('--ui-zoom'));
    });
    __check('EXACT ASK: Settings has a Display tab with Normal, Large and Larger', () => {
      openAppSettings('display');
      const picks = Array.from(document.querySelectorAll('#uiSizeRow [data-ui-size-pick]')).map(b => b.getAttribute('data-ui-size-pick'));
      if (picks.join() !== 'normal,large,larger') throw new Error(picks.join());
      const lit = document.querySelector('#uiSizeRow .active');
      if (!lit || lit.getAttribute('data-ui-size-pick') !== 'large') throw new Error('current size not lit');
    });
    __check('picking a size applies it now and remembers it on this computer', () => {
      document.querySelector('#uiSizeRow [data-ui-size-pick="larger"]').onclick();
      if (root.getAttribute('data-ui-size') !== 'larger' || root.style.getPropertyValue('--ui-zoom') !== '1.3') throw new Error('not applied');
      if (localStorage.getItem('frameUiSize') !== 'larger') throw new Error('not remembered');
      if (!document.querySelector('#uiSizeRow [data-ui-size-pick="larger"]').classList.contains('active')) throw new Error('not lit');
    });
    __check('Normal takes the zoom off entirely', () => {
      setUiSize('normal');
      if (root.hasAttribute('data-ui-size') || root.style.getPropertyValue('--ui-zoom')) throw new Error('still zoomed');
    });
    __check('a size that is not one of the three is ignored', () => {
      setUiSize('huge');
      if (root.hasAttribute('data-ui-size')) throw new Error('applied a made-up size');
      localStorage.setItem('frameUiSize', 'huge');
      if (_uiSizeGet() !== 'normal') throw new Error('read a made-up size as ' + _uiSizeGet());
    });
    __check('the panels are zoomed; the wall, the deck page and the exports are not', () => {
      const css = window.__css;
      const i = css.indexOf('/* UI SIZE (20.91');
      if (i < 0) throw new Error('no UI size rules');
      const block = css.slice(i, css.indexOf('zoom: var(--ui-zoom, 1); }', i));
      if (css.indexOf('.app-top-nav { zoom: var(--ui-zoom-nav') < 0) throw new Error('the header is not zoomed');
      ['.elev-sidebar', '#dsTools', '.dash-right-pane', '.frame-modal'].forEach(s => {
        if (block.indexOf(s) < 0) throw new Error(s + ' is not zoomed');
      });
      ['#scrollArea', '#wall', '#dsCenter', '.workspace'].forEach(s => {
        if (block.indexOf(s) >= 0) throw new Error(s + ' is zoomed: a drawing would change size');
      });
      if (block.indexOf(':not(.phone)') < 0) throw new Error('the phone layout is zoomed too');
    });
    __check('EXACT BUG: the header takes only the zoom the window has room for', () => {
      const nav = document.querySelector('.app-top-nav');
      // 1100px of controls in a 1200px window: Larger (1.3) would need 1430px.
      // On screen a zoomed box is its own width times the zoom it has now.
      const navZ = () => parseFloat(root.style.getPropertyValue('--ui-zoom-nav')) || parseFloat(root.style.getPropertyValue('--ui-zoom')) || 1;
      Array.prototype.forEach.call(nav.children, (k, i) => { k.getBoundingClientRect = () => ({ width: i === 0 ? 1100 * navZ() : 0 }); });
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1200 });
      setUiSize('larger');
      const nz = parseFloat(root.style.getPropertyValue('--ui-zoom-nav'));
      if (!(nz < 1.3)) throw new Error('header kept the full zoom: ' + nz);
      if (Math.abs(nz - (1200 - 24) / 1100) > 0.01) throw new Error('header zoom ' + nz + ' (window ' + window.innerWidth + ', ' + nav.children.length + ' children)');
      if (root.style.getPropertyValue('--ui-zoom') !== '1.3') throw new Error('the panels lost their zoom');
      setUiSize('normal');
      if (root.style.getPropertyValue('--ui-zoom-nav')) throw new Error('header zoom left behind at Normal');
    });
    __check('the zoomed boxes hold no drawing surface', () => {
      ['.app-top-nav', '.elev-sidebar', '#elevDockSlot', '#elev-wall-rail', '#dsTools', '.dash-right-pane', '.dash-left-pane'].forEach(s => {
        document.querySelectorAll(s).forEach(el => {
          if (el.querySelector('#wall, #dsCenter, #scrollArea')) throw new Error(s + ' contains a drawing surface');
        });
      });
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
