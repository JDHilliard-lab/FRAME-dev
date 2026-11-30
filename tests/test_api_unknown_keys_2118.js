// 21.18: FRAME_API.addItem({ product: 'Wallcovering (EGD)' }) quietly made Framed Art (the key is
// `category`), so a scripted deck put every EGD and WF on as framed art and nothing said so. A key
// a call does not take is now an error naming the keys it takes; `product` works when it names a
// type's product. setItem checks its keys the same way.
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
  window.HTMLElement.prototype.scrollIntoView = function () {};
  global.window = window; global.document = window.document; global.navigator = window.navigator;
  const testBlock = `
    window.__testResults = [];
    const __check = (label, fn) => { try { fn(); window.__testResults.push({ label, ok: true }); } catch (e) { window.__testResults.push({ label, ok: false, err: e.message }); } };
    window.__run = (async () => {
      _autosaveToldUser = true; scheduleAutosave = () => {}; pushHistory = () => {};
      renderDeckPageCanvas = async () => null; _dsBrandFontsReady = async () => {};
      dashProjectData = [];
      const api = window.FRAME_API;
      __check('EXACT BUG: product names the type, so a wallcovering is a wallcovering', () => {
        const r = api.addItem({ product: 'Wallcovering (EGD)', location: 'CELEBRATION', widthIn: 192, heightIn: 120 });
        if (r.error) throw new Error(r.error);
        const row = dashProjectData.find(x => x.id === r.ids[0]);
        if (!row || row.product !== 'Wallcovering (EGD)') throw new Error('made ' + (row && row.product));
        if (r.code.indexOf('EGD') !== 0) throw new Error('code ' + r.code);
      });
      __check('category still works, and window film is window film', () => {
        const r = api.addItem({ category: 'wf', widthIn: 50, heightIn: 40 });
        const row = dashProjectData.find(x => x.id === r.ids[0]);
        if (!row || row.product !== 'Window Film (WF)') throw new Error(JSON.stringify(r));
      });
      __check('EXACT BUG: an unknown key is an error that names the keys it takes, and adds nothing', () => {
        const n = dashProjectData.length;
        const r = api.addItem({ prodct: 'Wallcovering (EGD)' });
        if (!r.error || r.error.indexOf('prodct') < 0 || r.error.indexOf('category') < 0) throw new Error(JSON.stringify(r));
        if (dashProjectData.length !== n) throw new Error('a row was added anyway');
      });
      __check('an unknown product, or one that disagrees with category, is an error', () => {
        if (!api.addItem({ product: 'Poster' }).error) throw new Error('Poster accepted');
        if (!api.addItem({ product: 'Wallcovering (EGD)', category: 'framed' }).error) throw new Error('disagreement accepted');
      });
      __check('setItem refuses a key it does not take, and changes nothing', () => {
        const row = dashProjectData[0], loc = row.location;
        const r = api.setItem(row.id, { location: 'X', artwork_title: 'Y' });
        if (!r.error || r.error.indexOf('artwork_title') < 0) throw new Error(JSON.stringify(r));
        if (row.location !== loc) throw new Error('location changed though the call was refused');
        if (api.setItem(row.id, { title: 'Dusk' }).error) throw new Error('a good key was refused');
      });
    })();
  `;
  const quiet = console.error; console.error = () => {};
  try { window.eval(src + '\n' + testBlock); await window.__run; await new Promise(r => setTimeout(r, 20)); } catch (e) { console.error = quiet; console.error('LOAD/RUN FAILED:', e.message); process.exit(1); }
  console.error = quiet;
  const all = window.__testResults || [];
  const bad = all.filter(r => !r.ok);
  all.forEach(r => console.log((r.ok ? 'OK:  ' : 'FAIL:') + ' ' + r.label + (r.ok ? '' : ' -> ' + r.err)));
  console.log('\n--- Summary ---');
  console.log(bad.length ? bad.length + ' FAILURES' : 'ALL PASSED (' + all.length + ')');
  process.exit(bad.length ? 1 : 0);
})();
