// 21.27: "I just made a new page and it's blank and I want to add a page from the templates but I'm
// not getting the apply button" (Jordan). The Template Library (Deck Studio's top Templates tab) only
// had Add to deck, which adds ANOTHER page; applying lived in the Pages view's side panel, whose
// preview (and its Apply button) any redraw replaced. Now: the library offers Apply to page N for the
// selected editable page (main button when it is empty), its preview is drawn at the width shown,
// and _dsRenderCenter redraws an open template preview instead of wiping it.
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
    const S = window.__appSrc;
    const btn = (label, fn, primary) => { const b = document.createElement('button'); b.textContent = label; b.className = primary ? 'action-btn' : 'action-btn btn-secondary'; b.onclick = fn; return b; };
    const blank = { kind: 'layout', page: { id: 'p1', type: 'moodboard', title: 'New Page', elements: [] } };
    const quote = { selKey: 'b:narrative:0', name: 'Quote', els: [], source: 'builtin', catForBuiltin: 'narrative', els0: [] };

    __check('EXACT ASK: the library offers Apply to the selected blank page, as the main button', () => {
      _dsPages = [{ kind: 'fixed', fixed: 'cover' }, blank]; _dsIndex = 1;
      const actions = document.createElement('div');
      actions.appendChild(btn('Add to deck', () => {}, true));
      const b = _dsTplLibApplyInto(actions, quote, btn);
      if (!b) throw new Error('no Apply button for an editable page');
      if (b.textContent !== 'Apply to page 2') throw new Error('label: ' + b.textContent);
      if (actions.firstChild !== b || b.classList.contains('btn-secondary')) throw new Error('Apply is not the main button on an empty page');
      if (!actions.lastChild.classList.contains('btn-secondary')) throw new Error('Add to deck still competes as a main button');
    });
    __check('a page with content gets Apply as a secondary button, after Add to deck', () => {
      _dsPages = [{ kind: 'layout', page: { id: 'p2', type: 'moodboard', title: 'Keywords', elements: [{ type: 'text', x: 0, y: 0, w: 10, h: 10 }] } }]; _dsIndex = 0;
      const actions = document.createElement('div');
      actions.appendChild(btn('Add to deck', () => {}, true));
      const b = _dsTplLibApplyInto(actions, quote, btn);
      if (!b || b.textContent !== 'Apply to page 1: Keywords') throw new Error(b && b.textContent);
      if (actions.lastChild !== b || !b.classList.contains('btn-secondary')) throw new Error('order or weight wrong');
    });
    __check('a page that cannot take a template (a spec page) gets no Apply button', () => {
      _dsPages = [{ kind: 'spec', row: { id: 'ART-1' } }]; _dsIndex = 0;
      const actions = document.createElement('div');
      if (_dsTplLibApplyInto(actions, quote, btn)) throw new Error('offered Apply on a spec page');
    });
    __check('EXACT BUG: a redraw keeps the side panel preview and its Apply button', () => {
      _dsPages = [blank]; _dsIndex = 0; _dsInTemplateLibraryMode = false;
      _dsPreviewTemplateInCenter(quote);
      _dsRenderCenter();
      const labels = Array.from(document.querySelectorAll('#dsCenter button')).map(b => b.textContent);
      if (labels.indexOf('Apply to this page') < 0) throw new Error('the redraw wiped the preview: ' + labels.join('|'));
      _dsCancelTemplatePreview();
      if (Array.from(document.querySelectorAll('#dsCenter button')).some(b => b.textContent === 'Apply to this page')) throw new Error('Cancel did not end the preview');
    });
    __check('the library preview is drawn at the width it is shown, not a fixed 460', () => {
      const a = S.indexOf('function _dsRenderTemplatesTab('), z = S.indexOf('cats.forEach(cat =>', a);
      const body = S.slice(a, z);
      if (body.indexOf('const pw = 460') >= 0) throw new Error('still fixed at 460');
      if (body.indexOf('previewCol.clientWidth') < 0) throw new Error('does not read the column width');
    });
  `;
  window.__appSrc = src;
  const quietErr = console.error; console.error = () => {};
  try { window.eval(src + '\n' + testBlock); } catch (e) { console.error = quietErr; console.error('LOAD FAILED:', e.message); process.exit(1); }
  console.error = quietErr;
  let fail = 0; const all = window.__r || [];
  all.forEach(r => { if (r.ok) console.log('OK:   ' + r.label); else { fail++; console.log('FAIL: ' + r.label + ' -> ' + r.err); } });
  console.log('\n--- Summary ---');
  console.log(fail ? fail + ' FAILURES' : 'ALL PASSED (' + all.length + ')');
  process.exit(fail || !all.length ? 1 : 0);
})();
