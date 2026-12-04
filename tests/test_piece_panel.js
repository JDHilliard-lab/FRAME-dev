// 20.93: THE PIECE PANEL. "There are too many different places to make changes" (Sally).
// Figma's rule: what you select shows its properties beside it, the same panel wherever you
// selected it. One piece's everyday fields (size, location, title, artist, frame) now show in
// the Elevation side panel when one frame is selected, and at the top of Deck Studio's Page
// tab on a one-piece spec page; All details opens the Frame Dashboard on that row with a way
// back. Edits take the dashboard's own path.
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
  window.require_css = () => fs.readFileSync(path.join(__dirname, '..', 'style.css'), 'utf8');
  const testBlock = `
    window.__testResults = [];
    const __check = (label, fn) => { try { fn(); window.__testResults.push({ label, ok: true }); } catch (e) { window.__testResults.push({ label, ok: false, err: e.message }); } };
    _autosaveToldUser = true; scheduleAutosave = () => {};
    let pushes = 0; pushHistory = () => { pushes++; };
    const $ = (id) => document.getElementById(id);
    const ro = () => { _elevReadoutSync(); return $('elevReadout'); };
    const setup = () => {
      dashProjectData = [Object.assign(_cloneData(dashDefaultData), { id: 'ART.1', extW: 24, extH: 24, location: 'LOBBY' }),
                         Object.assign(_cloneData(dashDefaultData), { id: 'ART.2', extW: 18, extH: 12, location: 'BAR' })];
      elevations = [{ id: 'w1', name: 'Lobby', wallW: 144, wallH: 108, frames: [
        Object.assign(_cloneData(dashProjectData[0]), { letter: 'A', x: 20, y: 40, w: 24, h: 24, active: true, selected: false }),
        Object.assign(_cloneData(dashProjectData[1]), { letter: 'B', x: 60, y: 40, w: 18, h: 12, active: true, selected: false }) ] }];
      currentElevIndex = 0; elevFrames = elevations[0].frames; dashUnit = 'in'; elevUnit = 'in';
      pushes = 0;
    };

    // CHANGED 21.09: "when you select the artwork on the elevation, I think the left panel should
    // not fill with the item description. Maybe it can pop up on the outside of the elevation,
    // very subtle, similar to how Blender counts polygons" (Jordan). The side-panel card is gone;
    // what is selected reads in the drawing's corner (_elevReadoutSync). Its typed-size checks
    // went with it: sizes are edited in Items (Details).
    __check('EXACT ASK: selecting a frame no longer fills the side panel', () => {
      setup();
      elevFrames[1].selected = true; drawElevAll && 0; _elevReadoutSync();
      if ($('pieceInspectorElev')) throw new Error('the side-panel host is still in the page');
      if (document.querySelector('.piece-insp')) throw new Error('a piece card is on screen');
      const S = window.__src;
      if (S.indexOf('function _pieceInspectorSyncElev') >= 0 || S.indexOf('function _pieceInspectorInto') >= 0) throw new Error('the card code is still there');
    });
    __check('EXACT ASK: one frame selected reads in the drawing corner: code, letter, size, height, frame, location', () => {
      setup();
      dashProjectData[1].fCode = 'MICH-432-29'; dashProjectData[1].m1A = true; dashProjectData[1].m1T = 3; dashProjectData[1].m1ColorName = 'B97 White';
      dashProjectData[1].artworkTitle = 'Dusk'; dashProjectData[1].artist = 'R. Vale';
      elevFrames[1].selected = true;
      const el = ro(); const t = el.textContent;
      if (!el.closest('#view-elevation') || el.closest('#export-wrap')) throw new Error('not in the view, or inside what exports');
      ['ART.2', 'frame B', '18', '12', 'centre', 'AFF', 'from left', 'MICH-432-29', 'Mat 3', 'B97 White', 'BAR', 'Dusk', 'R. Vale'].forEach(w => { if (t.indexOf(w) < 0) throw new Error('missing ' + w + ' in: ' + t); });
      if (t.indexOf('46') < 0) throw new Error('centre height should be 40 + 12 / 2 = 46: ' + t);
      if (!el.querySelector('[data-er="frame"]') || !el.querySelector('[data-er="all"]')) throw new Error('no Change frame / Details');
    });
    __check('nothing selected shows the wall; several show their count, letters and overall size', () => {
      setup();
      let t = ro().textContent;
      if (t.indexOf('Lobby') < 0 || t.indexOf('2 frames') < 0) throw new Error('wall line: ' + t);
      elevFrames.forEach(f => { f.selected = true; });
      t = ro().textContent;
      if (t.indexOf('2 frames') < 0 || t.indexOf('A, B') < 0 || t.indexOf('overall') < 0) throw new Error('several: ' + t);
      if (t.indexOf('58') < 0) throw new Error('span should be 78 - 20 = 58: ' + t);
    });
    __check('it never takes clicks except on its links', () => {
      const C = window.require_css();
      const i = C.indexOf('.elev-readout {'); const rule = C.slice(i, C.indexOf('}', i));
      if (rule.indexOf('pointer-events: none') < 0) throw new Error('the readout would swallow clicks on the wall');
      if (C.indexOf('.elev-readout a { pointer-events: auto;') < 0) throw new Error('links not clickable');
    });
    __check('Details opens the piece in Items', () => {
      setup(); elevFrames[0].selected = true;
      let jumped = null; const _j = jumpToDashboard; jumpToDashboard = (id) => { jumped = id; };
      ro().querySelector('[data-er="all"]').click();
      jumpToDashboard = _j;
      if (jumped !== 'ART.1') throw new Error('jumped to ' + jumped);
    });
    __check('every wall redraw and every frame pick keeps the readout in step', () => {
      const S = window.__src;
      const i = S.indexOf('function drawElevAll() {');
      if (S.slice(i, S.indexOf('wireElevArtworkDrop', i)).indexOf('_elevReadoutSync()') < 0)   /* landmark, not 160 chars (21.38 added a line) */ throw new Error('drawElevAll does not sync the readout');
      const p = S.indexOf('function _fbPick(rec) {');
      if (S.slice(p, S.indexOf('function loadDashCustomSwatch', p)).indexOf('_pieceRefreshAll()') < 0) throw new Error('a frame pick does not refresh');
      const r = S.indexOf('function _pieceRefreshAll() {');
      if (S.slice(r, S.indexOf('\\n}\\n', r)).indexOf('_elevReadoutSync()') < 0) throw new Error('_pieceRefreshAll does not reach the readout');
    });
    // CHANGED 21.06: "I do not think we need the art spec in the right panel since it's labelled in
    // the spec page" (Jordan). The deck card is gone; a one-piece spec page offers Edit in Items.
    __check('a one-piece spec page offers Edit in Items, and no piece card, in Deck Studio\\'s Page tab', () => {
      setup();
      const S = window.__src;
      const i = S.indexOf('function _dsRenderTools() {');
      const body = S.slice(i, S.indexOf('// WHERE THIS PAGE SITS', i));
      if (body.indexOf("_pieceInspectorInto(t, desc.row, 'deck')") >= 0) throw new Error('the piece card is back in the Page tab');
      if (body.indexOf("_pieceOpenAll(row0, 'deck')") < 0) throw new Error('no Edit in Items link');
      if (body.indexOf('desc.members.length > 1') < 0) throw new Error('a group page would show one of its pieces as if it were the page');
    });
    __check('All details from a deck page opens the dashboard on that row, with a way back to the page', () => {
      setup();
      _dsPages = [{ kind: 'spec', title: 'ART.2', row: dashProjectData[1], members: [dashProjectData[1]] }]; _dsIndex = 0;
      let went = null, picked = null;
      const sv = switchView, sd = selectDashRow;
      switchView = (v) => { went = v; }; selectDashRow = (i) => { picked = i; };
      try { _pieceOpenAll(dashProjectData[1], 'deck'); } finally { switchView = sv; selectDashRow = sd; }
      if (went !== 'dashboard' || picked !== 1) throw new Error('went ' + went + ' row ' + picked);
      if (!_viewReturn || _viewReturn.view !== 'deck' || _viewReturn.key !== _deckPageKey(_dsPages[0])) throw new Error('no way back: ' + JSON.stringify(_viewReturn));
      _viewReturn = null;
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
