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
    _dsQueuePreview = () => calls.push('build');
    _dsPriorityRerender = () => calls.push('thumb');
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
