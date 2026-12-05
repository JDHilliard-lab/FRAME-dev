// 21.43: "would be nice to have a swap feature too: click one image, drag it to the frame and it swaps
// images. also, need to have a remove artwork option too, the clear button does not seem to work,
// especially when I'm shuffling through the options and locking in a selection" (Jordan).
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const path = require('path');
(async () => {
  const root = path.join(__dirname, '..');
  const src = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  const htmlSrc = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const dom = new JSDOM(htmlSrc, { url: 'https://example.com/', pretendToBeVisual: true, runScripts: 'outside-only', virtualConsole: new VirtualConsole() });
  const { window } = dom;
  window.HTMLCanvasElement.prototype.getContext = () => null;
  window.fetch = () => Promise.reject(new Error('no network in test'));
  global.window = window; global.document = window.document; global.navigator = window.navigator;
  window.__src = src;
  const testBlock = `
    window.__testResults = [];
    const __check = async (label, fn) => { try { await fn(); window.__testResults.push({ label, ok: true }); } catch (e) { window.__testResults.push({ label, ok: false, err: e.message }); } };
    _autosaveToldUser = true; scheduleAutosave = () => {};
    let pushes = 0; pushHistory = () => { pushes++; };
    let toasts = []; _toast = (t, b) => { toasts.push(t + ': ' + b); };
    const $ = (id) => document.getElementById(id);
    const row = (id, extra) => Object.assign(_cloneData(dashDefaultData), { id, extW: 24, extH: 30, product: 'Framed Art', artworkUrl: '', artworkFile: '', imageCode: '' }, extra || {});
    const fr = (id, letter, x) => ({ id, letter, x, y: 30, w: 24, h: 30, active: true, dimTo: [] });
    const byId = (id) => dashProjectData.find(r => r.id === id);
    const seed = () => {
      dashProjectData = [
        row('ART.1A', { artworkUrl: 'data:a', artworkFile: 'pic-a', imageCode: 'pic-a', artworkTitle: 'Dawn', artist: 'Vale', artZoom: 1.4, folderArt: 'pic-a' }),
        row('ART.1B', { artworkUrl: 'data:b', artworkFile: 'pic-b', imageCode: 'pic-b', artworkTitle: 'Dusk', artist: 'Moss' }),
        row('ART.1C'),
        row('EGD.1', { product: 'Wallcovering (EGD)', artworkUrl: 'data:wall', artworkFile: 'wall', extW: 144, extH: 108 }),
        row('ART.2A', { artworkUrl: 'data:c', artworkFile: 'pic-c', imageCode: 'pic-c', folderArt: 'pic-c', folderKept: true }),
      ];
      elevations = [{ id: 'w1', name: 'LOBBY', wallW: 144, wallH: 108, personPos: { x: -60 }, frames: [fr('ART.1A', 'A', 10), fr('ART.1B', 'B', 50), fr('ART.1C', 'C', 90), Object.assign(fr('EGD.1', 'D', 0), { w: 144, h: 108, y: 0 })] },
                    { id: 'w2', name: 'BAR', wallW: 144, wallH: 108, personPos: { x: -60 }, frames: [fr('ART.2A', 'A', 10), fr('ART.1B', 'B', 60)] }];
      dashProjectData.forEach((r, i) => pushUpdatesToElevations(i));
      currentElevIndex = 0; elevFrames = elevations[0].frames; elevPersonPos = elevations[0].personPos;
      pushes = 0; toasts = []; editorialContent.artBin = [];
    };

    await __check('EXACT ASK: swap trades the two pictures and everything that goes with them, as one undo step', () => {
      seed();
      if (!swapElevArtwork('A', 'B')) throw new Error('swap refused');
      const a = byId('ART.1A'), b = byId('ART.1B');
      if (a.artworkFile !== 'pic-b' || a.artworkTitle !== 'Dusk' || a.artist !== 'Moss' || a.folderArt !== undefined) throw new Error('A now: ' + JSON.stringify({ f: a.artworkFile, t: a.artworkTitle, fa: a.folderArt }));
      if (b.artworkFile !== 'pic-a' || b.artworkTitle !== 'Dawn' || b.artZoom !== 1.4 || b.folderArt !== 'pic-a') throw new Error('B now: ' + JSON.stringify({ f: b.artworkFile, t: b.artworkTitle, z: b.artZoom, fa: b.folderArt }));
      if (elevations[1].frames[1].artworkUrl !== 'data:a') throw new Error('the same piece on another wall did not follow');
      if (elevFrames[0].artworkUrl !== 'data:b') throw new Error('the wall frame did not follow');
      if (pushes !== 1) throw new Error(pushes + ' history steps');
    });
    await __check('a swap only happens between art frames, and needs a picture on one side', () => {
      seed();
      if (!_elevSwapTargetFor(0, ['B']) || _elevSwapTargetFor(0, ['B']).letter !== 'B') throw new Error('A over B should swap');
      if (_elevSwapTargetFor(0, ['D'])) throw new Error('a wallcovering under the pointer would swap');
      if (_elevSwapTargetFor(3, ['A'])) throw new Error('dragging the wallcovering would swap');
      if (_elevSwapTargetFor(0, ['A'])) throw new Error('a frame swapped with itself');
      if (!_elevSwapTargetFor(2, ['A'])) throw new Error('an empty frame dropped on a full one should take its picture');
      byId('ART.1A').artworkUrl = ''; byId('ART.1A').artworkFile = '';
      if (_elevSwapTargetFor(2, ['A'])) throw new Error('two empty frames swapped nothing');
      elevFrames[1].layer = 'top'; elevFrames[0].layer = 'art';
      if (_elevSwapTargetFor(1, ['A'])) throw new Error('frames on different layers swapped');
    });
    await __check('EXACT ASK: dragging a frame and letting go over another swaps them, and the dragged frame goes back', () => {
      seed(); elevScale = 4;
      const target = document.createElement('div'); target.className = 'frame-vis'; target.setAttribute('data-frame-letter', 'B');
      document.elementsFromPoint = () => [target];
      const el = document.createElement('div');
      makeElevDraggable(el, 0);
      el.onmousedown({ clientX: 100, clientY: 100, target: el, preventDefault() {}, stopPropagation() {} });
      document.onmousemove({ clientX: 260, clientY: 104 });
      document.onmouseup({ clientX: 260, clientY: 104 });
      if (elevFrames[0].x !== 10 || elevFrames[0].y !== 30) throw new Error('dragged frame left at ' + elevFrames[0].x + ',' + elevFrames[0].y);
      if (byId('ART.1A').artworkFile !== 'pic-b' || byId('ART.1B').artworkFile !== 'pic-a') throw new Error('not swapped');
      if (pushes !== 1) throw new Error(pushes + ' history steps');
      // over empty wall it is an ordinary move
      seed(); document.elementsFromPoint = () => [];
      el.onmousedown({ clientX: 100, clientY: 100, target: el, preventDefault() {}, stopPropagation() {} });
      document.onmousemove({ clientX: 140, clientY: 100 });
      document.onmouseup({ clientX: 140, clientY: 100 });
      if (elevFrames[0].x === 10 || byId('ART.1A').artworkFile !== 'pic-a') throw new Error('a plain move swapped or did not move');
      delete document.elementsFromPoint;
    });
    await __check('EXACT ASK: Remove artwork empties the selected frames; a placed picture goes to Art on hold, a shuffled one does not', () => {
      seed();
      elevFrames[0].selected = true; elevFrames[1].selected = true;
      _elevReadoutSync();
      const link = document.querySelector('#elevReadout [data-er="rmart"]');
      if (!link || link.textContent !== 'Remove artwork') throw new Error('no Remove artwork in the readout');
      link.click();
      if (byId('ART.1A').artworkUrl || byId('ART.1B').artworkUrl || byId('ART.1A').folderArt) throw new Error('not emptied');
      if (byId('ART.1B').artworkTitle) throw new Error('title left behind');
      if (elevations[1].frames[1].artworkUrl) throw new Error('other wall still shows it');
      const bin = editorialContent.artBin.map(e => e.art.artworkFile);
      if (bin.join() !== 'pic-b') throw new Error('Art on hold holds: ' + bin.join());
      if (pushes !== 1) throw new Error(pushes + ' history steps');
    });
    await __check('one selected frame with a picture also offers Remove artwork; an empty one does not', () => {
      seed(); elevFrames[1].selected = true; _elevReadoutSync();
      if (!document.querySelector('#elevReadout [data-er="rmart"]')) throw new Error('missing on a full frame');
      elevFrames[1].selected = false; elevFrames[2].selected = true; _elevReadoutSync();
      if (document.querySelector('#elevReadout [data-er="rmart"]')) throw new Error('offered on an empty frame');
    });
    await __check('EXACT BUG: Clear after Keep still clears, kept pictures included, on the walls chosen; dropped pictures stay', () => {
      seed();
      _ffSettings.scope = 'all';
      let asked = null; const cd = _confirmDestroy; _confirmDestroy = (o) => { asked = o; o.onConfirm(); };
      try { _ffClear(); } finally { _confirmDestroy = cd; }
      if (!asked || asked.undoable !== true || asked.body.indexOf('kept') < 0) throw new Error('dialog: ' + JSON.stringify(asked && asked.body));
      if (byId('ART.1A').artworkUrl || byId('ART.2A').artworkUrl) throw new Error('a folder picture (kept or not) was left');
      if (byId('ART.1B').artworkFile !== 'pic-b') throw new Error('a dropped picture was cleared');
      seed(); _ffSettings.scope = 'wall';
      _confirmDestroy = (o) => o.onConfirm();
      try { _ffClear(); } finally { _confirmDestroy = cd; }
      if (byId('ART.1A').artworkUrl || !byId('ART.2A').artworkUrl) throw new Error('This wall cleared the wrong walls');
      _ffSettings.scope = 'all';
    });
    await __check('Keep protects from Shuffle but not from Clear; the panel says how many are kept', () => {
      seed(); elevFrames.forEach(f => { f.selected = f.letter === 'A'; });
      _ffKeep(false);
      const a = byId('ART.1A'); if (!a.folderKept || _ffOwns(a) || !_ffFromFolder(a)) throw new Error(JSON.stringify(a));
      _ffPool = [{ file: {}, base: 'x', name: 'x.jpg', w: 1, h: 1, ratio: 1 }];
      const p = document.getElementById('ffPanel'); if (p) p.remove();
      openFillFromFolder();
      const st = $('ffStatus').textContent;
      if (st.indexOf('2 kept') < 0) throw new Error('status: ' + st);
      if (!$('ffPanel').querySelector('[data-ff="remove"]')) throw new Error('no Remove selected in the panel');
      $('ffPanel').remove();
    });
    await __check('status reads "1 frame holds", not "1 frame hold"', () => {
      seed(); _ffPool = [{ file: {}, base: 'x', name: 'x.jpg', w: 1, h: 1, ratio: 1 }];
      openFillFromFolder();
      const st = $('ffStatus').textContent; $('ffPanel').remove();
      if (st.indexOf('1 frame holds a shuffled picture') !== 0) throw new Error(st);
    });
    await __check('21.44 EXACT ASK: Option-drag carries only the picture: the frame never moves, the pictures swap', () => {
      seed(); elevScale = 4;
      const target = document.createElement('div'); target.className = 'frame-vis'; target.setAttribute('data-frame-letter', 'B');
      document.elementsFromPoint = () => [target];
      const el = document.createElement('div');
      makeElevDraggable(el, 0);
      el.onmousedown({ clientX: 100, clientY: 100, altKey: true, target: el, preventDefault() {}, stopPropagation() {} });
      if (!document.getElementById('elevPicGhost')) throw new Error('no picture follows the pointer');
      document.onmousemove({ clientX: 180, clientY: 120 });
      if (elevFrames[0].x !== 10 || elevFrames[0].y !== 30) throw new Error('the frame moved during an Option-drag: ' + elevFrames[0].x + ',' + elevFrames[0].y);
      document.onmouseup({ clientX: 180, clientY: 120 });
      if (document.getElementById('elevPicGhost')) throw new Error('the picture copy was left on screen');
      if (byId('ART.1A').artworkFile !== 'pic-b' || byId('ART.1B').artworkFile !== 'pic-a') throw new Error('not swapped');
      if (elevFrames[0].x !== 10 || pushes !== 1) throw new Error('frame x ' + elevFrames[0].x + ', ' + pushes + ' history steps');
      // let go over empty wall: nothing changes, nothing in history
      seed(); document.elementsFromPoint = () => [];
      el.onmousedown({ clientX: 100, clientY: 100, altKey: true, target: el, preventDefault() {}, stopPropagation() {} });
      document.onmousemove({ clientX: 180, clientY: 120 });
      document.onmouseup({ clientX: 180, clientY: 120 });
      if (elevFrames[0].x !== 10 || byId('ART.1A').artworkFile !== 'pic-a' || pushes !== 0) throw new Error('a dropped-nowhere Option-drag changed something');
      delete document.elementsFromPoint;
    });
    await __check('Option on an empty frame or a wallcovering is not a picture drag (Alt still picks a locked wallcovering)', () => {
      seed();
      if (_elevPicDragOk(elevFrames[2])) throw new Error('an empty frame would carry nothing');
      if (_elevPicDragOk(elevFrames[3])) throw new Error('a wallcovering would be carried as a picture');
      if (!_elevPicDragOk(elevFrames[0])) throw new Error('a full art frame should carry its picture');
    });
    window.__done = true;
  `;
  try { window.eval('(async () => {\n' + src + '\n' + testBlock + '\n})()'); } catch (e) { console.error('LOAD/RUN FAILED:', e.message); process.exit(1); }
  for (let i = 0; i < 100 && !window.__done; i++) await new Promise(r => setTimeout(r, 50));
  const all = window.__testResults || [];
  const bad = all.filter(r => !r.ok);
  all.forEach(r => console.log((r.ok ? 'OK:  ' : 'FAIL:') + ' ' + r.label + (r.ok ? '' : ' -> ' + r.err)));
  console.log('\n--- Summary ---');
  console.log(bad.length || !all.length ? bad.length + ' FAILURES' : 'ALL PASSED (' + all.length + ')');
  process.exit(bad.length || !all.length ? 1 : 0);
})();
