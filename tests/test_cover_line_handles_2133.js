// 21.33: "when selecting the arrow line it's hard to select one of the ends to make it longer or
// shorter, I have to hide all the other text boxes ... locking the text layers does not help. Also
// when selecting the text the screen jumps a little to make room for the tools" (Jordan, cover page).
// An arrow's end dots were z-index 20 under elements drawn at 100 + z; a locked box swallowed the
// mousedown; the toolbar row was 28px tall empty and 44px with buttons.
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
    _autosaveToldUser = true; scheduleAutosave = () => {};
    const page = { id: 'cv', type: 'moodboard', title: 'Cover', elements: [
      { type: 'text', text: 'FORD OFFICES', x: 0.1, y: 0.3, w: 0.3, size: 0.05, z: 1, locked: true },
      { type: 'arrow', x1: 0.1, y1: 0.4, x2: 0.4, y2: 0.4, z: 2 },
      { type: 'text', text: 'THE HUB PHASE B', x: 0.1, y: 0.38, w: 0.6, size: 0.15, z: 3 },
    ] };
    _dsPages = [{ kind: 'layout', page: page }]; _dsIndex = 0;
    _mbActiveCanvasId = 'dsLayoutCanvas';
    _mbPage = () => page; _mbEls = () => page.elements;
    let canvas = document.getElementById('dsLayoutCanvas');
    if (!canvas) { canvas = document.createElement('div'); canvas.id = 'dsLayoutCanvas'; document.body.appendChild(canvas); }
    _mbCanvas = () => canvas;
    _mbSelected = 1; _mbSel = [1];
    try { renderMoodboardCanvas(); } catch (e) { window.__renderErr = e.message; }
    const kids = Array.from(canvas.children);
    const topZ = Math.max.apply(null, kids.filter(k => k.dataset.idx).map(k => parseInt(k.style.zIndex, 10) || 0));

    __check('EXACT BUG: a selected arrow\\'s end handles sit above the text box overlapping them', () => {
      if (window.__renderErr) throw new Error('render threw: ' + window.__renderErr);
      const dots = kids.filter(k => !k.dataset.idx && k.style.borderRadius === '50%' && k.onmousedown);
      if (dots.length !== 2) throw new Error('expected 2 end handles, got ' + dots.length);
      dots.forEach(d => { if ((parseInt(d.style.zIndex, 10) || 0) <= topZ) throw new Error('handle z ' + d.style.zIndex + ' is under an element at ' + topZ); });
    });
    __check('a locked text box lets the pointer through to what is under it', () => {
      const b = kids.find(k => k.dataset.idx === '0');
      if (!b) throw new Error('locked box not drawn');
      if (b.style.pointerEvents !== 'none') throw new Error('locked box still takes the pointer');
      if (b.onmousedown) throw new Error('locked box still has a mousedown');
    });
    __check('an unlocked text box still takes the pointer', () => {
      const b = kids.find(k => k.dataset.idx === '2');
      if (!b || b.style.pointerEvents === 'none' || !b.onmousedown) throw new Error('unlocked box lost its pointer');
    });
    __check('the toolbar row above the page keeps one height (room for its 30px buttons)', () => {
      const st = document.getElementById('dsToolbar').getAttribute('style');
      if (st.indexOf('min-height:45px') < 0 || st.indexOf('box-sizing:border-box') < 0) throw new Error(st);
    });
  `;
  const quietErr = console.error; console.error = () => {};
  try { window.eval(src + '\n' + testBlock); } catch (e) { console.error = quietErr; console.error('LOAD FAILED:', e.message); process.exit(1); }
  console.error = quietErr;
  let fail = 0; const all = window.__r || [];
  all.forEach(r => { if (r.ok) console.log('OK:   ' + r.label); else { fail++; console.log('FAIL: ' + r.label + ' -> ' + r.err); } });
  console.log('\n--- Summary ---');
  console.log(fail ? fail + ' FAILURES' : 'ALL PASSED (' + all.length + ')');
  process.exit(fail || !all.length ? 1 : 0);
})();
