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
  const testBlock = `
    window.__testResults = [];
    const __check = (label, fn) => { try { fn(); window.__testResults.push({ label, ok: true }); } catch (e) { window.__testResults.push({ label, ok: false, err: e.message }); } };
    _autosaveToldUser = true; scheduleAutosave = () => {};
    let pushes = 0; pushHistory = () => { pushes++; };
    const $ = (id) => document.getElementById(id);
    const host = () => $('pieceInspectorElev');
    const setup = () => {
      dashProjectData = [Object.assign(_cloneData(dashDefaultData), { id: 'ART.1', extW: 24, extH: 24, location: 'LOBBY' }),
                         Object.assign(_cloneData(dashDefaultData), { id: 'ART.2', extW: 18, extH: 12, location: 'BAR' })];
      elevations = [{ id: 'w1', name: 'Lobby', wallW: 144, wallH: 108, frames: [
        Object.assign(_cloneData(dashProjectData[0]), { letter: 'A', x: 20, y: 40, w: 24, h: 24, active: true, selected: false }),
        Object.assign(_cloneData(dashProjectData[1]), { letter: 'B', x: 60, y: 40, w: 18, h: 12, active: true, selected: false }) ] }];
      currentElevIndex = 0; elevFrames = elevations[0].frames; dashUnit = 'in'; elevUnit = 'in';
      host().removeAttribute('data-for'); host().innerHTML = '';
      pushes = 0;
    };

    __check('EXACT ASK: one frame selected on the wall shows its piece panel in the side panel', () => {
      setup();
      elevFrames[1].selected = true;
      _pieceInspectorSyncElev();
      if (host().style.display !== 'block') throw new Error('hidden');
      const box = host().querySelector('.piece-insp');
      if (!box || box.getAttribute('data-piece') !== 'ART.2') throw new Error('wrong piece: ' + (box && box.getAttribute('data-piece')));
      ['extW', 'extH', 'location', 'artworkTitle', 'artist'].forEach(k => { if (!box.querySelector('[data-piece-field="' + k + '"]')) throw new Error('no ' + k + ' field'); });
      if (!box.querySelector('[data-piece-act="frame"]') || !box.querySelector('[data-piece-act="all"]')) throw new Error('no Change frame / All details');
      if (box.querySelector('[data-piece-field="extW"]').value !== '18') throw new Error('shows ' + box.querySelector('[data-piece-field="extW"]').value);
    });
    __check('nothing or several selected: no panel', () => {
      setup();
      _pieceInspectorSyncElev();
      if (host().style.display !== 'none' || host().firstChild) throw new Error('shown with nothing selected');
      elevFrames.forEach(f => { f.selected = true; });
      _pieceInspectorSyncElev();
      if (host().style.display !== 'none') throw new Error('shown with two selected');
    });
    __check('EXACT ASK: a size typed in the panel changes the piece, the wall and the undo history', () => {
      setup();
      elevFrames[0].selected = true; _pieceInspectorSyncElev();
      const inp = host().querySelector('[data-piece-field="extW"]');
      inp.value = '30'; inp.onchange();
      if (dashProjectData[0].extW !== 30) throw new Error('row ' + dashProjectData[0].extW);
      if (elevFrames[0].w !== 30) throw new Error('wall frame ' + elevFrames[0].w);
      if (pushes < 1) throw new Error('no undo step');
    });
    __check('a size that is not a size is put back, not written', () => {
      setup();
      elevFrames[0].selected = true; _pieceInspectorSyncElev();
      const inp = host().querySelector('[data-piece-field="extW"]');
      inp.value = '-4'; inp.onchange();
      if (dashProjectData[0].extW !== 24 || pushes) throw new Error('wrote ' + dashProjectData[0].extW);
      if (inp.value !== '24') throw new Error('field left at ' + inp.value);
    });
    __check('text fields write straight to the piece', () => {
      setup();
      elevFrames[0].selected = true; _pieceInspectorSyncElev();
      const inp = host().querySelector('[data-piece-field="location"]');
      inp.value = 'ATRIUM'; inp.onchange();
      if (dashProjectData[0].location !== 'ATRIUM') throw new Error(dashProjectData[0].location);
    });
    __check('a redraw while typing in the panel does not rebuild it under the cursor', () => {
      setup();
      elevFrames[0].selected = true; _pieceInspectorSyncElev();
      const inp = host().querySelector('[data-piece-field="artist"]');
      inp.focus();
      _pieceInspectorSyncElev();
      if (!host().contains(inp)) throw new Error('the field being typed in was replaced');
      inp.blur();
      _pieceInspectorSyncElev();
      if (host().contains(inp)) throw new Error('not refreshed once typing stopped');
    });
    __check('every wall redraw keeps the panel in step with the selection', () => {
      const S = window.__src;
      const i = S.indexOf('function drawElevAll() {');
      if (S.slice(i, i + 160).indexOf('_pieceInspectorSyncElev()') < 0) throw new Error('drawElevAll does not sync the panel');
      const p = S.indexOf('function _fbPick(rec) {');
      if (S.slice(p, S.indexOf('function loadDashCustomSwatch', p)).indexOf('_pieceRefreshAll()') < 0) throw new Error('a frame pick does not refresh the panel');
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
