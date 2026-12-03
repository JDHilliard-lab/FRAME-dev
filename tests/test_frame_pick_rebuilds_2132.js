// 21.32: "the change frame on the spec page does not seem to update when I pick a new frame from
// there" (Jordan). Change frame on a deck page opens the frame library; a pick lands through
// loadDashFromCustomLibrary, which redrew Items and the walls but never Deck Studio, so a built spec
// page kept the old moulding until the preview button. With the studio open, the page on screen is
// now rebuilt (_dsAfterFrameApply -> _dsRebuildNow, the same path a dropped image takes).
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
    window.__done = (async () => {
      _autosaveToldUser = true; scheduleAutosave = () => {};
      let calls = [];
      _dsBuildPage = () => calls.push('build');
      _dsPriorityRerender = () => calls.push('thumb');
      _dsRefresh = () => {}; _dsRenderCenter = () => {}; _toast = () => {};
      const _realST = setTimeout; setTimeout = (fn, ms) => { if (!ms) { fn(); return 0; } return _realST(fn, ms); };
      syncDashAndCalculate = () => calls.push('sync');
      _libEntryToDataUrl = () => Promise.resolve('data:image/png;base64,SWATCH');
      dashLocalLibrary = { V: { C: [{ code: 'NEW-01', file: 'x.png', width: 2 }] } };
      const opt = (id, v) => { const s = document.getElementById(id); const o = document.createElement('option'); o.value = v; o.textContent = v; s.appendChild(o); s.value = v; };
      opt('libVendor', 'V'); opt('libCollection', 'C');
      dashProjectData.length = 0;
      dashProjectData.push(Object.assign(_cloneData(dashDefaultData), { id: 'ART-1' }));
      dashSelectedRowIndex = 0;
      const pick = async () => {
        calls = [];
        loadDashFromCustomLibrary(0);
        await new Promise(r => _realST(r, 0));
        if (typeof dashActiveImageObj.onload === 'function') dashActiveImageObj.onload();
      };

      let open = true; _dsIsOpen = () => open;
      _deckPageList = () => _dsPages.slice();   // 21.34 re-reads the list; the harness's pages are the deck
      _dsPages = [{ kind: 'spec', row: dashProjectData[0], _specTpl: 'frameRight' }]; _dsIndex = 0;
      await pick();
      __check('EXACT BUG: a frame picked with Deck Studio open rebuilds the spec page on screen', () => {
        if (dashProjectData[0].fCode !== 'NEW-01') throw new Error('the frame did not land: ' + dashProjectData[0].fCode);
        if (calls.join(',') !== 'sync,build') throw new Error(calls.join(','));
      });
      _dsPages = [{ kind: 'spec', row: dashProjectData[0], _specTpl: 'custom' }];
      await pick();
      __check('a freeform page (live HTML) refreshes its thumbnail instead', () => {
        if (calls.join(',') !== 'sync,thumb') throw new Error(calls.join(','));
      });
      open = false;
      _dsPages = [{ kind: 'spec', row: dashProjectData[0], _specTpl: 'frameRight' }];
      await pick();
      __check('with Deck Studio closed (picking in Items) no deck page is built', () => {
        if (calls.join(',') !== 'sync') throw new Error(calls.join(','));
      });
      // 21.34: "on the spec page I can only change it once". The pick's syncDashAndCalculate
      // REPLACES the row object; the page descriptor kept the old one, so from the second pick on
      // the page was rebuilt with the first pick's frame.
      open = true;
      const realList = () => _dsPages.slice();
      _deckPageList = () => [{ kind: 'spec', row: dashProjectData[0], _specTpl: 'frameRight' }];
      _dsPages = _deckPageList(); _dsIndex = 0;
      let drawn = null;
      _dsBuildPage = () => { drawn = _dsPages[_dsIndex].row; };
      dashProjectData[0] = Object.assign({}, dashProjectData[0], { fCode: 'SECOND-PICK' });
      _dsAfterFrameApply();
      _deckPageList = realList;
      __check('EXACT BUG 21.34: after the row object is replaced, the page is built from the NEW row', () => {
        if (!drawn) throw new Error('no build');
        if (drawn !== dashProjectData[0] || drawn.fCode !== 'SECOND-PICK') throw new Error('page drew ' + drawn.fCode);
      });
      __check('21.34: Change frame on the page finds its piece by code, not by the object it was drawn with', () => {
        const S = window.__appSrc; const a = S.indexOf('function _dsArtHotspots('), z = S.indexOf('function _dsArtHotLight(', a);
        const body = S.slice(a, z);
        if (body.indexOf('_pieceRowIndex(row)') >= 0) throw new Error('still looks the row up by object');
      });
      // 21.36: "I tried to update the frames in the elevation area ... the frame does not update".
      // pushUpdatesToElevations writes the wall's frames but draws nothing; on the Walls view the
      // pick now redraws the wall.
      open = false;
      let drew = 0; drawElevAll = () => { drew++; };
      const ve = document.getElementById('view-elevation');
      ve.classList.add('active');
      await pick();
      __check('EXACT BUG 21.36: a frame picked on the Walls view redraws the wall', () => {
        if (!drew) throw new Error('the wall was not redrawn');
      });
      ve.classList.remove('active'); drew = 0;
      await pick();
      __check('21.36: a pick made elsewhere (Items) does not redraw the hidden wall', () => {
        if (drew) throw new Error('redrew a hidden wall');
      });
    })();
  `;
  const quietErr = console.error; console.error = () => {};
  window.__appSrc = src;
  try { window.eval(src + '\n' + testBlock); await window.__done; } catch (e) { console.error = quietErr; console.error('LOAD FAILED:', e.message); process.exit(1); }
  console.error = quietErr;
  let fail = 0; const all = window.__r || [];
  all.forEach(r => { if (r.ok) console.log('OK:   ' + r.label); else { fail++; console.log('FAIL: ' + r.label + ' -> ' + r.err); } });
  console.log('\n--- Summary ---');
  console.log(fail ? fail + ' FAILURES' : 'ALL PASSED (' + all.length + ')');
  process.exit(fail || !all.length ? 1 : 0);
})();
