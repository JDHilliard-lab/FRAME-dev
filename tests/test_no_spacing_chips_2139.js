// 21.39: "get rid of the row of ABCDEF letters which forms under the icons ... we have the autospace
// now" (Jordan). The per-frame spacing chips (toggleElevDimTarget) are gone; Auto space pairs frames
// and a spacing dim is removed by clicking it on the wall (hideDim), which must keep working.
const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
(async () => {
  const root = path.join(__dirname, '..');
  const src = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
  const htmlSrc = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const dom = new JSDOM(htmlSrc, { url: 'https://example.com/', pretendToBeVisual: true, runScripts: 'outside-only' });
  const { window } = dom;
  window.HTMLCanvasElement.prototype.getContext = () => null;
  window.fetch = () => Promise.reject(new Error('no network in test'));
  global.window = window; global.document = window.document; global.navigator = window.navigator;
  window.__css = css; window.__src = src;
  const testBlock = `
    window.__testResults = [];
    const __check = (label, fn) => { try { fn(); window.__testResults.push({ label, ok: true }); } catch (e) { window.__testResults.push({ label, ok: false, err: e.message }); } };
    _autosaveToldUser = true; scheduleAutosave = () => {}; pushHistory = () => {};
    const F = (letter, x, dimTo) => ({ id: 'ART.' + letter, letter, x, y: 40, w: 20, h: 20, active: true, dimTo: dimTo || [] });
    const seed = () => {
      elevations = [{ id: 'w1', name: 'LOBBY', wallW: 144, wallH: 108, frames: [F('A', 20, ['B']), F('B', 50, ['C']), F('C', 80)] }];
      currentElevIndex = 0; elevFrames = elevations[0].frames;
      dashProjectData = elevFrames.map(f => ({ id: f.id, extW: 20, extH: 20 }));
    };
    __check('EXACT ASK: no row of letter chips under a frame, even with spacing set', () => {
      seed(); initElevControls();
      const rows = document.querySelectorAll('#frame-controls .compact-frame-item');
      if (rows.length !== 3) throw new Error(rows.length + ' rows');
      if (document.querySelector('#frame-controls .frame-item-targets-row')) throw new Error('the chip row is still drawn');
      rows.forEach(r => { const b = Array.from(r.querySelectorAll('button')).map(x => x.textContent.trim()); if (b.some(t => /^[A-Z]$/.test(t))) throw new Error('a letter button: ' + b.join('|')); });
    });
    __check('EXACT ASK: no Wall Align or Edge in the row or its header; icons always show', () => {
      seed(); initElevControls();
      const row = document.querySelector('#frame-controls .compact-frame-item');
      if (row.querySelector('[onclick*="snapFrameTo"]') || row.querySelector('[onclick*="EdgeGap"]')) throw new Error('a Wall Align or Edge button is still in the row');
      if (row.querySelectorAll('.frame-col-act').length !== 4) throw new Error(row.querySelectorAll('.frame-col-act').length + ' action columns (move, edit, dupe, del)');
      const hdr = document.querySelector('.elev-col-icons').textContent;
      if (/Wall Align|Edge/i.test(hdr)) throw new Error('header still says: ' + hdr);
      if (document.querySelectorAll('.elev-col-icons > *').length !== 6) throw new Error('header columns: ' + document.querySelectorAll('.elev-col-icons > *').length);
      if (window.__css.indexOf('--elev-col-template: 100px 38px 26px 26px 26px 26px;') < 0) throw new Error('grid template not six columns');
      if (window.__css.indexOf('.frame-col-act { opacity: 0') >= 0) throw new Error('icons still hidden until hover');
      ['snapFrameToHang', 'snapFrameToWallCenter', 'openEdgeGapPopover', 'toggleEdgeGapVisibility'].forEach(fn => { if (window.__src.indexOf('function ' + fn + '(') >= 0) throw new Error(fn + ' still defined'); });
    });
    __check('EXACT ASK: the Edge gap tile is out of Layout guides', () => {
      if (document.getElementById('edgeGapToggle')) throw new Error('Edge gap tile still there');
      if (!document.getElementById('dimToggle') || !document.getElementById('groupBoxToggle')) throw new Error('took a neighbour with it');
    });
    __check('an old wall with edge-gap dims still draws them, and a click on one removes it', () => {
      seed(); elevFrames[0].distToggles = { ceiling: false, floor: true, left: false, right: false };
      elevResolvedWallW = 144; elevResolvedWallH = 108; elevScale = 5; elevUnit = 'in'; dimVisibility.edgeGap = true;
      drawPerFrameDistanceDims();
      if (!document.getElementById('floor-ceiling-layer').children.length) throw new Error('old edge gap no longer drawn');
      hideDim('edge-A-floor');
      if (elevFrames[0].distToggles.floor) throw new Error('click did not remove it');
    });
    __check('21.40: the header is inset by the row padding plus its border, so headings sit over their icons', () => {
      const C = window.__css;
      const r = C.slice(C.indexOf('.compact-frame-item {'), C.indexOf('}', C.indexOf('.compact-frame-item {')));
      const h = C.slice(C.indexOf('.elev-col-header {'), C.indexOf('}', C.indexOf('.elev-col-header {')));
      const pad = +(/padding: \\d+px (\\d+)px/.exec(r) || [])[1], bw = +(/border: (\\d+)px/.exec(r) || [])[1];
      const hp = +(/padding: \\d+(?:px)? (\\d+)px/.exec(h) || [])[1];
      if (!(pad >= 0) || !(bw >= 0) || hp !== pad + bw) throw new Error('header side padding ' + hp + ' vs row ' + pad + ' + border ' + bw);
    });
    __check('the toggle and its CSS are gone', () => {
      if (window.__src.indexOf('function toggleElevDimTarget') >= 0) throw new Error('toggleElevDimTarget still defined');
      if (window.__css.indexOf('.frame-item-targets') >= 0) throw new Error('chip CSS left behind');
    });
    __check('Auto space still pairs neighbours', () => {
      seed(); elevFrames.forEach(f => { f.dimTo = []; });
      _autoSpacePairs(elevFrames);
      if (elevFrames[0].dimTo.join() !== 'B' || elevFrames[1].dimTo.join() !== 'C') throw new Error(JSON.stringify(elevFrames.map(f => f.dimTo)));
    });
    __check('clicking a spacing dim on the wall still removes that one pair', () => {
      seed(); hideDim('spacing-h-A-B');
      if (elevFrames[0].dimTo.length || elevFrames[1].dimTo.join() !== 'C') throw new Error(JSON.stringify(elevFrames.map(f => f.dimTo)));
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
