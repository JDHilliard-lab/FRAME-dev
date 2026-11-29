// 21.05: CHANGE IT ON THE PAGE. "make the panel on the right even smaller by allowing to click the
// frame on the page and change it ... the dims are showing in the spec on the page, so do not
// really need it showing on the right ... two Elevation breaker pages check boxes and I think they
// do the same thing ... change the image on the spec page by hovering over the image or if it's
// missing you can drag an image into it. I just want to avoid the flashing" (Jordan).
//   - No blank beat: a redraw moves the picture already on screen (same src) or keeps it under the
//     new one until that has decoded (_dsBuiltPicInto). A new <img> paints nothing until decoded.
//   - The deck piece panel drops width / height and the frame row; the Elevation one keeps them.
//   - One breaker row: Off | This piece | Every set (_setUnitBreakerScope), sub-options under it.
//   - A hover layer per piece on a spec page (_dsArtHotspots): Change frame, Replace / Add image.
//   - The art rects ride the render's doc, and the newest-started render's lists win.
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
    window.__run = (async () => {
      _autosaveToldUser = true; scheduleAutosave = () => {}; pushHistory = () => {};
      _dsRefresh = () => {}; _dsSelectUnit = () => {}; _dsClearBuiltAll = () => {};
      const toasts = []; _toast = (a, b) => toasts.push(a);
      const mkRow = (o) => Object.assign(_cloneData(dashDefaultData), o);
      __check('EXACT BUG: a redraw of the same picture moves the one on screen, never re-makes it', () => {
        const old = document.createElement('div'); const prev = document.createElement('img'); prev.src = 'data:image/jpeg;base64,AAAA'; old.appendChild(prev);
        const page = document.createElement('div');
        const got = _dsBuiltPicInto(page, 'data:image/jpeg;base64,AAAA', prev);
        if (got !== prev) throw new Error('a new image was made for the same picture (it paints blank until decoded)');
        if (page.querySelectorAll('img').length !== 1 || prev.parentNode !== page) throw new Error('not moved onto the new page');
      });
      __check('EXACT BUG: a NEW picture goes over the old, and the old stays until the new one decodes', () => {
        const prev = document.createElement('img'); prev.src = 'data:image/jpeg;base64,OLD';
        Object.defineProperty(prev, 'complete', { get: () => true });
        const page = document.createElement('div');
        let release; const P = new Promise(r => { release = r; });
        const realCreate = document.createElement.bind(document);
        let made = null;
        document.createElement = (t) => { const e = realCreate(t); if (t === 'img') { made = e; e.decode = () => P; } return e; };
        try { _dsBuiltPicInto(page, 'data:image/jpeg;base64,NEW', prev); } finally { document.createElement = realCreate; }
        const imgs = page.querySelectorAll('img');
        if (imgs.length !== 2 || imgs[0] !== prev || imgs[1] !== made) throw new Error('old under new expected, got ' + imgs.length);
        if (prev.getAttribute('data-ds-held') !== '1') throw new Error('the old picture is not marked held');
        window.__release = release; window.__pg = page; window.__prev = prev;
      });
      window.__release(); await new Promise(r => setTimeout(r, 0));
      __check('...and once the new picture has decoded, the old one leaves', () => {
        if (window.__prev.parentNode === window.__pg) throw new Error('the held picture stayed');
        if (window.__pg.querySelectorAll('img').length !== 1) throw new Error('page has ' + window.__pg.querySelectorAll('img').length + ' pictures');
      });
      __check('the centre redraw picks the newest DECODED picture to carry over', () => {
        const S = window.__src;
        const a = S.indexOf('function _dsRenderCenter()');
        const body = S.slice(a, S.indexOf('c.innerHTML = ', a));
        if (body.indexOf('im.complete && im.naturalWidth > 0') < 0) throw new Error('a mid-swap page could hand over its undecoded picture');
        const bi = S.indexOf("const _builtSrc = (desc.kind === 'spec')");
        if (S.slice(bi, S.indexOf('return;', bi)).indexOf('_dsBuiltPicInto(page, _builtSrc,') < 0) throw new Error('the built page still makes a fresh image every redraw');
      });
      __check('EXACT ASK: the deck piece panel has no size and no frame row; the wall panel keeps both', () => {
        const row = mkRow({ id: 'ART.1', extW: 24, extH: 30, location: 'LOBBY' });
        dashProjectData = [row];
        const d = document.createElement('div'); _pieceInspectorInto(d, row, 'deck');
        if (d.querySelector('[data-piece-field="extW"]') || d.querySelector('[data-piece-field="extH"]')) throw new Error('size still in the deck panel');
        if (d.querySelector('[data-piece-act="frame"]')) throw new Error('frame row still in the deck panel');
        if (!d.querySelector('[data-piece-field="location"]') || !d.querySelector('.piece-insp-tip')) throw new Error('location or the on-page tip missing');
        const e = document.createElement('div'); _pieceInspectorInto(e, row, 'elev');
        if (!e.querySelector('[data-piece-field="extW"]') || !e.querySelector('[data-piece-act="frame"]')) throw new Error('the wall panel lost size or frame');
      });
      const unitDesc = () => ({ kind: 'spec', type: 'perPiece', title: 'ART.1', row: dashProjectData[0], members: [dashProjectData[0]], _ovKey: 'ART.1', _unitKey: 'ART.1' });
      // UPDATED 21.06: the row is an on/off switch; This piece only / Every set and the two options
      // show only while it is on (test_panel_one_screen.js has the rest).
      __check('EXACT ASK: ONE breaker control: a switch, and its options only while it is on', () => {
        dashProjectData = [mkRow({ id: 'ART.1', extW: 24, extH: 30 })];
        editorialContent.elevBreakers = false; delete editorialContent.unitBreakers;
        const head = document.createElement('div');
        _dsUnitPagesInto(head, unitDesc());
        _dsBreakerToggleInto(head, false);
        if (head.textContent.indexOf('Add elevation breaker page') >= 0) throw new Error('the deck-wide tick box is still drawn beside the row');
        const sw = head.querySelector('#dsUnitBreaker');
        if (!sw || sw.getAttribute('role') !== 'switch' || sw.getAttribute('aria-checked') !== 'false') throw new Error('no off switch');
        if (head.querySelector('#dsBreakerNoPlan') || head.querySelector('#dsUnitBreakerScope')) throw new Error('options shown while off');
        editorialContent.unitBreakers = { 'spec:ART.1': true };
        const on = document.createElement('div');
        _dsUnitPagesInto(on, unitDesc());
        _dsBreakerToggleInto(on, false);
        const segs = Array.from(on.querySelectorAll('#dsUnitBreakerScope button')).map(b => b.textContent).join('|');
        if (segs !== 'This piece only|Every set') throw new Error('scope: ' + segs);
        const row = on.querySelector('#dsUnitBreakerRow');
        if (!row.querySelector('#dsBreakerNoPlan') || !row.querySelector('#dsBreakerSkipFlat')) throw new Error('sub-options not under the row');
        if (on.querySelectorAll('input[type=checkbox]').length !== 2) throw new Error(on.querySelectorAll('input[type=checkbox]').length + ' tick boxes');
        delete editorialContent.unitBreakers;
      });
      __check('the row writes the right thing: Every set is the deck, This piece is only this one', () => {
        editorialContent.elevBreakers = false; delete editorialContent.unitBreakers;
        _setUnitBreakerScope('ART.1', 'this');
        if (editorialContent.elevBreakers || !_specUnitBreakerOn('ART.1', false)) throw new Error('This piece');
        _setUnitBreakerScope('ART.1', 'all');
        if (!editorialContent.elevBreakers || (editorialContent.unitBreakers && 'spec:ART.1' in editorialContent.unitBreakers)) throw new Error('Every set should be the deck switch, no exception');
        toasts.length = 0;
        _setUnitBreakerScope('ART.1', 'this');
        if (editorialContent.elevBreakers || !_specUnitBreakerOn('ART.1', false)) throw new Error('This piece from Every set');
        if (!toasts.length) throw new Error('the other sets lost theirs without a word');
        _setUnitBreakerScope('ART.1', 'off');
        if (_specUnitBreakerOn('ART.1', _elevBreakers())) throw new Error('Off');
      });
      __check('a panel with no row of its own still gets the full deck block', () => {
        const d = document.createElement('div'); _dsBreakerToggleInto(d, false);
        if (d.textContent.indexOf('Add elevation breaker page') < 0 || d.querySelectorAll('input[type=checkbox]').length !== 3) throw new Error('fallback block changed');
      });
      __check('EXACT ASK: point at a piece on the page: Change frame and Replace image; Add image when empty', () => {
        const a = mkRow({ id: 'ART.1', artworkUrl: 'data:image/png;base64,AA' }), b = mkRow({ id: 'ART.2', artworkUrl: '' });
        const g = mkRow({ id: 'EGD.1', product: FLAT_GRAPHIC_PRODUCTS[0] });
        dashProjectData = [a, b, g];
        const desc = { kind: 'spec', title: 'ART.1', row: a, members: [a, b, g] };
        _specArtRects[_deckPageKey(desc)] = [{ id: 'ART.1', x: 600, y: 100, w: 280, h: 350 }, { id: 'ART.2', x: 100, y: 100, w: 200, h: 200 }, { id: 'EGD.1', x: 300, y: 300, w: 100, h: 100 }];
        const page = document.createElement('div');
        _dsPlanBacklinks(page, desc);
        const hots = page.querySelectorAll('.ds-art-hot');
        if (hots.length !== 3) throw new Error(hots.length + ' hover layers');
        const acts = (h) => Array.from(h.querySelectorAll('[data-art-act]')).map(x => x.textContent).join('|');
        if (acts(hots[0]) !== 'Change frame|Replace image') throw new Error('ART.1: ' + acts(hots[0]));
        if (acts(hots[1]) !== 'Change frame|Add image' || !hots[1].querySelector('.ds-art-hot-hint')) throw new Error('ART.2: ' + acts(hots[1]));
        if (acts(hots[2]).indexOf('Change frame') >= 0) throw new Error('a wallcovering offered a frame');
        if (hots[0].style.left !== (600 / 936 * 100) + '%' || hots[0].style.width !== (280 / 936 * 100) + '%') throw new Error('not on the recorded rect: ' + hots[0].style.cssText);
        let sel = -1, opened = 0; const s0 = selectDashRow, o0 = openFrameBrowser;
        selectDashRow = (i) => { sel = i; }; openFrameBrowser = () => { opened++; };
        try { hots[0].querySelector('[data-art-act="frame"]').onclick({ preventDefault() {}, stopPropagation() {} }); }
        finally { selectDashRow = s0; openFrameBrowser = o0; }
        if (sel !== 0 || opened !== 1) throw new Error('Change frame did not open the library on that piece');
      });
      __check('the layer lets the pointer through; only its buttons take clicks, lit by the page', () => {
        const S = window.__src;
        if (S.indexOf("page.addEventListener('mousemove', (e) => _dsArtHotLight(page, e.clientX, e.clientY));") < 0) throw new Error('not lit by the page');
        const a = S.indexOf('function _dsWireSpecArtDrop(');
        if (S.slice(a, S.indexOf('function _dsRenderCenterFloorplan', a)).indexOf('_dsArtHotLight(page, e.clientX, e.clientY)') < 0) throw new Error('a dragged file does not light its piece');
      });
      __check('the art rects ride the doc, and an older render cannot overwrite a newer one', () => {
        const older = {}, newer = {};
        _specPlanRectsBegin(older, 'spec:RACE'); _specPlanRectsBegin(newer, 'spec:RACE');
        _specArtRectAdd('ART.9', 10, 10, 100, 100, newer); _specArtRectAdd('ART.9', 50, 50, 20, 20, older);
        if (newer._artRects.length !== 1 || older._artRects.length !== 1) throw new Error('rects did not go to their own doc');
        _specPlanRectsCommit(newer); _specPlanRectsCommit(older);
        const r = _specArtRects['spec:RACE'][0];
        if (r.w !== 100) throw new Error('the render that started first, finishing last, won: ' + JSON.stringify(r));
      });
    })();
  `;
  window.__src = src;
  const quiet = console.error, qw = console.warn; console.error = () => {}; console.warn = () => {};
  try { window.eval(src + '\n' + testBlock); await window.__run; await new Promise(r => setTimeout(r, 20)); } catch (e) { console.error = quiet; console.error('LOAD/RUN FAILED:', e.message); process.exit(1); }
  console.error = quiet; console.warn = qw;
  const all = window.__testResults || [];
  const bad = all.filter(r => !r.ok);
  all.forEach(r => console.log((r.ok ? 'OK:  ' : 'FAIL:') + ' ' + r.label + (r.ok ? '' : ' -> ' + r.err)));
  console.log('\n--- Summary ---');
  console.log(bad.length ? bad.length + ' FAILURES' : 'ALL PASSED (' + all.length + ')');
  process.exit(bad.length ? 1 : 0);
})();
