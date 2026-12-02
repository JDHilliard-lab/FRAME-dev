// 21.26: "when dropping images on the spec page, they do not update on their own, I have to hit the
// refresh button, can it be an instant update like it does when I drop images into the frame in the
// items tab" (Jordan). _dsPlaceArtFile placed the art and queued only the rail thumbnail, so the
// centre kept its last full build (_dsBuilt) and the build button went yellow. It now queues the
// page build (_dsQueuePreview), the way a panel edit does (_igPanelRedraw), and never fires the
// thumbnail job first (that raises _igNoCapture under the build). A freeform page is live HTML and
// has nothing to build, so it keeps the thumbnail refresh.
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
  window.HTMLCanvasElement.prototype.getContext = () => ({});
  window.fetch = () => Promise.reject(new Error('no network in test'));
  global.window = window; global.document = window.document; global.navigator = window.navigator;
  const testBlock = `
    window.__r = [];
    const __check = (label, fn) => { try { fn(); window.__r.push({ label, ok: true }); } catch (e) { window.__r.push({ label, ok: false, err: e.message }); } };
    _autosaveToldUser = true; scheduleAutosave = () => {};
    let calls = [];
    // 21.31: a drop builds at once (no 700 ms queue) and shows the file in the frame first.
    _dsQueuePreview = () => calls.push('queued');
    _dsBuildPage = () => calls.push('build');
    _dsIsOpen = () => true;
    _dsPriorityRerender = () => calls.push('thumb');
    const _realST = setTimeout; setTimeout = (fn, ms) => { if (!ms) { fn(); return 0; } return _realST(fn, ms); };
    _dsRefresh = () => {}; _dsRenderCenter = () => {}; renderDashTable = () => {}; _toast = () => {};
    processArtworkFile = (f, cb) => cb('data:image/png;base64,AAAA', 'NEWART', 10, 10);
    const setup = () => {
      calls = [];
      dashProjectData.length = 0;
      dashProjectData.push(Object.assign(_cloneData(dashDefaultData), { id: 'ART-1', artworkUrl: '' }));
    };
    const file = { name: 'NEWART.jpg', type: 'image/jpeg' };

    __check('EXACT BUG: a drop on a built spec page queues the page build, so it updates by itself', () => {
      setup();
      _dsPlaceArtFile({ kind: 'spec', row: dashProjectData[0], _specTpl: 'frameRight' }, 'ART-1', file);
      if (dashProjectData[0].imageCode !== 'NEWART') throw new Error('the art did not land on the piece');
      if (calls.indexOf('build') < 0) throw new Error('no page build queued: ' + calls.join(','));
    });
    __check('the thumbnail job is not fired ahead of the build (it would block the wall capture)', () => {
      setup();
      _dsPlaceArtFile({ kind: 'spec', row: dashProjectData[0], _specTpl: 'installGuide', _install: true }, 'ART-1', file);
      if (calls.join(',') !== 'build') throw new Error(calls.join(','));
    });
    __check('21.31: no 700 ms wait: the build is started straight away, not queued', () => {
      setup();
      _dsPlaceArtFile({ kind: 'spec', row: dashProjectData[0], _specTpl: 'frameSpecDetail' }, 'ART-1', file);
      if (calls.indexOf('queued') >= 0) throw new Error('went through the 700 ms queue: ' + calls.join(','));
      if (calls[0] !== 'build') throw new Error(calls.join(','));
    });
    __check('21.31: the dropped picture goes into the frame on screen before the file is processed', () => {
      setup();
      const c = document.getElementById('dsCenter'); c.innerHTML = '';
      Object.assign(dashProjectData[0], { product: 'Framed Art', extW: 24, extH: 30, fW: 1, m1A: true, m1L: 3, m1R: 3, m1T: 3, m1B: 3 });
      const desc = { kind: 'spec', row: dashProjectData[0], _specTpl: 'frameSpecDetail' };
      const page = document.createElement('div'); page.setAttribute('data-ds-key', _deckPageKey(desc)); c.appendChild(page);
      page._rects = { art: [{ id: 'ART-1', x: 100, y: 50, w: 240, h: 300 }] };
      const real = processArtworkFile; let seenFirst = null;
      processArtworkFile = (f, cb) => { seenFirst = !!page.querySelector('.ds-art-instant'); };
      URL.createObjectURL = () => 'blob:x'; URL.revokeObjectURL = () => {};
      _dsPlaceArtFile(desc, 'ART-1', file);
      processArtworkFile = real;
      if (seenFirst !== true) throw new Error('no picture in the frame before processing');
      const im = page.querySelector('.ds-art-instant');
      // opening = box less moulding (1in) + mat (3in) a side, at 10 px-units per inch
      if (im.style.left !== (140 / 936 * 100) + '%' || im.style.width !== (160 / 936 * 100) + '%') throw new Error(im.style.left + ' / ' + im.style.width);
    });
    __check('a freeform page (live HTML, nothing to build) still refreshes its thumbnail', () => {
      setup();
      _dsPlaceArtFile({ kind: 'spec', row: dashProjectData[0], _specTpl: 'custom' }, 'ART-1', file);
      if (calls.join(',') !== 'thumb') throw new Error(calls.join(','));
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
