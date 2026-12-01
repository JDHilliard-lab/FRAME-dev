// 21.23: "when I make the display large the frame preview zooms in way too much, I actually do not
// need it to enlarge the frame preview... it also does not look good on the project page on deck
// studio" (Jordan). Display size zooms the chrome (20.91). The Items preview sat inside the zoomed
// right pane: it measured its box with getBoundingClientRect (zoomed pixels) and set the frame's
// size in panel pixels, which the pane zoomed AGAIN, so Large drew the frame 1.15x too big for its
// box. The Workbench, a drawing of pages, was zoomed with the Project tab and cramped. Both are now
// put back at 1 (zoom multiplies down the tree), like the wall and the deck page.
const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
(async () => {
  const root = path.join(__dirname, '..');
  const src = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
  const htmlSrc = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  let pass = 0, fail = 0;
  const check = (label, fn) => { try { fn(); pass++; console.log('OK:   ' + label); } catch (e) { fail++; console.log('FAIL: ' + label + ' -> ' + e.message); } };
  const rules = [];
  css.replace(/([^{}]+)\{([^{}]*)\}/g, (m, sel, body) => { rules.push({ sel: sel.trim(), body }); return m; });
  const undo = rules.filter(r => r.body.indexOf('zoom: calc(1 / var(--ui-zoom, 1))') >= 0);
  check('EXACT BUG: the frame preview is put back at 1 under Display size', () => {
    if (!undo.some(r => r.sel.indexOf('html[data-ui-size]:not(.phone) .preview-container') >= 0)) throw new Error('the preview is still zoomed with its pane');
  });
  check('EXACT ASK: the Workbench is put back at 1 too', () => {
    if (!undo.some(r => r.sel.indexOf('html[data-ui-size]:not(.phone) #dsProjRight') >= 0)) throw new Error('the Workbench is still zoomed');
  });
  check('neither is in the zoom-up list itself (that would cancel the undo)', () => {
    const up = rules.filter(r => r.body.indexOf('zoom: var(--ui-zoom, 1)') >= 0).map(r => r.sel).join(',');
    if (up.indexOf('.preview-container') >= 0 || up.indexOf('#dsProjRight') >= 0) throw new Error(up);
  });

  const dom = new JSDOM(htmlSrc, { url: 'https://example.com/', pretendToBeVisual: true, runScripts: 'outside-only' });
  const { window } = dom;
  window.HTMLCanvasElement.prototype.getContext = () => null;
  window.fetch = () => Promise.reject(new Error('no network in test'));
  global.window = window; global.document = window.document; global.navigator = window.navigator;
  const testBlock = `
    window.__r = [];
    const __check = (label, fn) => { try { fn(); window.__r.push({ label, ok: true }); } catch (e) { window.__r.push({ label, ok: false, err: e.message }); } };
    _autosaveToldUser = true; scheduleAutosave = () => {};
    const fake = (h) => {
      let proj = document.getElementById('dsTabProject');
      if (!proj) { proj = document.createElement('div'); proj.id = 'dsTabProject'; document.body.appendChild(proj); }
      let col = document.getElementById('dsProjRight');
      if (!col) { col = document.createElement('div'); col.id = 'dsProjRight'; proj.appendChild(col); }
      Object.defineProperty(proj, 'clientHeight', { configurable: true, get: () => h });
      return col;
    };
    __check('EXACT BUG: the bench height is scaled into real pixels when Display size zooms the tab', () => {
      const col = fake(700);
      setUiSize('larger');
      _wbFit();
      const want = Math.round(700 * 1.3) - 36;
      if (parseFloat(col.style.height) !== want) throw new Error(col.style.height + ' not ' + want + 'px');
    });
    __check('at Normal the bench height is the tab height, as before', () => {
      const col = fake(700);
      setUiSize('normal');
      _wbFit();
      if (parseFloat(col.style.height) !== 664) throw new Error(col.style.height);
    });
  `;
  const quiet = console.error; console.error = () => {};
  try { window.eval(src + '\n' + testBlock); } catch (e) { console.error = quiet; console.error('LOAD FAILED:', e.message); process.exit(1); }
  console.error = quiet;
  (window.__r || []).forEach(r => { if (r.ok) { pass++; console.log('OK:   ' + r.label); } else { fail++; console.log('FAIL: ' + r.label + ' -> ' + r.err); } });
  console.log('\n--- Summary ---');
  console.log(fail ? fail + ' FAILURES' : 'ALL PASSED (' + pass + ')');
  process.exit(fail || pass < 5 ? 1 : 0);
})();
