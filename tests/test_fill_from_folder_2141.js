// 21.41: FILL FROM FOLDER. "link a folder of images ... trigger images to show up in all the frames
// in this salon hang ... click randomize so I can hit it over and over ... populate all walls that had
// empty frames ... then curate manually, removing pieces and adding pieces" (Jordan).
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
    const $ = (id) => document.getElementById(id);
    // a seeded rng so the rolls are repeatable
    const rng = (seed) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    const P = (base, w, h) => ({ file: { name: base + '.jpg', size: w * h, lastModified: 1 }, name: base + '.jpg', base, w, h, ratio: w / h });
    const row = (id, w, h, extra) => Object.assign(_cloneData(dashDefaultData), { id, extW: w, extH: h, product: 'Framed Art', artworkUrl: '', artworkFile: '', imageCode: '' }, extra || {});
    const fr = (id, letter, w, h) => ({ id, letter, x: 10, y: 10, w, h, active: true, dimTo: [] });
    const seed = () => {
      dashProjectData = [row('ART.1A', 24, 36), row('ART.1B', 36, 24), row('ART.1C', 30, 30), row('ART.2A', 20, 30),
                         row('ART.2B', 40, 28, { artworkUrl: 'data:mine', artworkFile: 'mine', imageCode: 'mine' }),
                         row('EGD.1', 120, 96, { product: 'Wallcovering (EGD)' })];
      elevations = [{ id: 'w1', name: 'LOBBY', wallW: 315, wallH: 108, frames: [fr('ART.1A', 'A', 24, 36), fr('ART.1B', 'B', 36, 24), fr('ART.1C', 'C', 30, 30)] },
                    { id: 'w2', name: 'BAR', wallW: 200, wallH: 108, frames: [fr('ART.2A', 'A', 20, 30), fr('ART.2B', 'B', 40, 28), fr('EGD.1', 'C', 120, 96)] }];
      currentElevIndex = 0; elevFrames = elevations[0].frames;
      pushes = 0;
    };
    const POOL = [P('tall1', 800, 1200), P('tall2', 900, 1300), P('tall3', 700, 1000), P('wide1', 1200, 800), P('wide2', 1500, 1000), P('sq1', 1000, 1000), P('sq2', 900, 950)];
    _ffDecode = (e) => Promise.resolve({ u: 'data:image/jpeg;base64,' + e.base, n: e.base, w: e.w, h: e.h, file: e.file });
    const byId = (id) => dashProjectData.find(r => r.id === id);

    await __check('image sizes come from the file header: PNG, GIF, WebP, and a sideways phone JPEG is turned', () => {
      const png = new Uint8Array(40); png.set([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]); png.set([0, 0, 3, 0x20], 16); png.set([0, 0, 2, 0x58], 20);
      let d = _ffDimsFromBytes(png); if (!d || d.w !== 800 || d.h !== 600) throw new Error('png ' + JSON.stringify(d));
      const gif = new Uint8Array(40); gif.set([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x40, 0x01, 0xF0, 0x00]);
      d = _ffDimsFromBytes(gif); if (!d || d.w !== 320 || d.h !== 240) throw new Error('gif ' + JSON.stringify(d));
      const webp = new Uint8Array(40); webp.set([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x58]);
      webp.set([0x1F, 0x03, 0x00], 24); webp.set([0x57, 0x02, 0x00], 27);
      d = _ffDimsFromBytes(webp); if (!d || d.w !== 800 || d.h !== 600) throw new Error('webp ' + JSON.stringify(d));
      // JPEG: APP1 Exif (big-endian, orientation 6) then SOF0 4000 x 3000
      const app1 = [0xFF, 0xE1, 0x00, 0x22, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00, 0x4D, 0x4D, 0x00, 0x2A, 0x00, 0x00, 0x00, 0x08, 0x00, 0x01, 0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, 0x00, 0x06, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00];
      const sof = [0xFF, 0xC0, 0x00, 0x11, 0x08, 0x0B, 0xB8, 0x0F, 0xA0, 0x03, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
      const jpg = new Uint8Array([0xFF, 0xD8].concat(app1, sof));
      d = _ffDimsFromBytes(jpg); if (!d || d.w !== 3000 || d.h !== 4000) throw new Error('jpeg sideways ' + JSON.stringify(d));
      jpg[2 + 29] = 1;   // orientation 1: as stored
      d = _ffDimsFromBytes(jpg); if (!d || d.w !== 4000 || d.h !== 3000) throw new Error('jpeg upright ' + JSON.stringify(d));
      if (_ffDimsFromBytes(new Uint8Array(40)) !== null) throw new Error('garbage gave a size');
    });
    await __check('the plan matches shape, never repeats, and never gives a frame the picture it already had', () => {
      const T = [{ id: 'a', ratio: 0.66, current: 'tall1' }, { id: 'b', ratio: 0.66, current: '' }, { id: 'c', ratio: 1.5, current: '' }, { id: 'd', ratio: 1, current: '' }];
      for (let s = 1; s < 40; s++) {
        const plan = _ffPlan(T, POOL, { matchShape: true, repeats: false }, rng(s));
        if (Object.keys(plan).length !== 4) throw new Error('seed ' + s + ': ' + Object.keys(plan).length + ' filled');
        if (plan.a.base === 'tall1') throw new Error('frame a got its own picture back');
        if (!/^tall/.test(plan.a.base) || !/^tall/.test(plan.b.base) || !/^wide/.test(plan.c.base) || !/^sq/.test(plan.d.base)) throw new Error('shape: ' + ['a', 'b', 'c', 'd'].map(k => plan[k].base));
        if (new Set(Object.values(plan)).size !== 4) throw new Error('a picture used twice');
      }
      const many = Array.from({ length: 10 }, (_, i) => ({ id: 't' + i, ratio: 0.7, current: '' }));
      const tight = _ffPlan(many, POOL, { matchShape: true, repeats: false }, rng(3));
      if (Object.keys(tight).length !== 7) throw new Error('no repeats: ' + Object.keys(tight).length + ' (7 pictures)');
      const loose = _ffPlan(many, POOL, { matchShape: true, repeats: true }, rng(3));
      if (Object.keys(loose).length !== 10) throw new Error('repeats on: ' + Object.keys(loose).length);
      const t2 = _ffPlan(many.slice(0, 3), POOL, { matchShape: true, repeats: false }, rng(5));
      if (!Object.values(t2).every(p => /^tall/.test(p.base))) throw new Error('nearest shape first: ' + Object.values(t2).map(p => p.base));
    });
    await __check('EXACT ASK: one Shuffle fills every empty frame on every wall, as one undo step', async () => {
      seed(); _ffPool = POOL.slice(); _ffSettings.scope = 'all'; _ffSettings.matchShape = true; _ffSettings.repeats = false;
      await _ffShuffle();
      ['ART.1A', 'ART.1B', 'ART.1C', 'ART.2A'].forEach(id => { const r = byId(id); if (!r.artworkUrl || r.folderArt !== r.artworkFile || r.imageCode !== r.artworkFile) throw new Error(id + ' not filled: ' + JSON.stringify({ u: r.artworkUrl, f: r.artworkFile, fa: r.folderArt })); });
      if (byId('ART.2B').artworkFile !== 'mine') throw new Error('a picture the designer placed was replaced');
      if (byId('EGD.1').artworkUrl) throw new Error('a wallcovering got a photo');
      if (!/^tall/.test(byId('ART.1A').artworkFile) || !/^wide/.test(byId('ART.1B').artworkFile) || !/^sq/.test(byId('ART.1C').artworkFile)) throw new Error('shapes wrong');
      if (elevations[1].frames[0].artworkUrl !== byId('ART.2A').artworkUrl) throw new Error('the other wall\\'s frame did not get the picture');
      if (pushes !== 1) throw new Error(pushes + ' history steps for one roll');
    });
    await __check('EXACT ASK: Shuffle again re-rolls; a frame you dropped your own picture on, or kept, stays', async () => {
      const before = {}; ['ART.1A', 'ART.1B', 'ART.1C', 'ART.2A'].forEach(id => { before[id] = byId(id).artworkFile; });
      // the designer curates: drops their own picture on ART.1B, keeps ART.1C
      const r = byId('ART.1B'); r.artworkUrl = 'data:own'; r.artworkFile = 'their-pick';
      elevFrames.forEach(f => { f.selected = f.id === 'ART.1C'; });
      _ffKeep(false);
      // CHANGED 21.43: Keep marks the piece (folderKept) instead of forgetting it came from the folder, so Clear can find it.
      if (!byId('ART.1C').folderKept || _ffOwns(byId('ART.1C'))) throw new Error('Keep selected did not take the piece');
      pushes = 0; await _ffShuffle();
      if (byId('ART.1B').artworkFile !== 'their-pick') throw new Error('Shuffle replaced a picture the designer dropped');
      if (byId('ART.1C').artworkFile !== before['ART.1C']) throw new Error('Shuffle replaced a kept picture');
      if (byId('ART.1A').artworkFile === before['ART.1A'] || byId('ART.2A').artworkFile === before['ART.2A']) throw new Error('the rest did not change: ' + byId('ART.1A').artworkFile + ' / ' + byId('ART.2A').artworkFile);
      if (pushes !== 1) throw new Error('one roll, ' + pushes + ' steps');
    });
    await __check('a piece edited in Items keeps its folder mark (unknown keys carry over)', () => {
      const S = window.__src;
      if (S.indexOf('for (const k in row) { if (!(k in _assembledRow)) _assembledRow[k] = row[k]; }') < 0) throw new Error('the assembled row no longer carries unknown keys: folderArt would be lost');
    });
    await __check('This wall fills only the wall on screen', async () => {
      seed(); _ffPool = POOL.slice(); _ffSettings.scope = 'wall';
      await _ffShuffle();
      if (!byId('ART.1A').artworkUrl || byId('ART.2A').artworkUrl) throw new Error('scope ignored');
      _ffSettings.scope = 'all';
    });
    await __check('Clear empties only the frames still holding a shuffled picture, undoably', async () => {
      seed(); _ffPool = POOL.slice(); await _ffShuffle();
      const r = byId('ART.1B'); r.artworkUrl = 'data:own'; r.artworkFile = 'their-pick';
      let asked = null; const cd = _confirmDestroy; _confirmDestroy = (o) => { asked = o; o.onConfirm(); };
      try { _ffClear(); } finally { _confirmDestroy = cd; }
      if (!asked || asked.undoable !== true) throw new Error('not asked as undoable');
      if (byId('ART.1A').artworkUrl || byId('ART.1A').folderArt) throw new Error('shuffled picture not cleared');
      if (byId('ART.1B').artworkFile !== 'their-pick' || byId('ART.2B').artworkFile !== 'mine') throw new Error('cleared a designer picture');
      if (elevations[0].frames[0].artworkUrl) throw new Error('the wall frame still shows it');
    });
    await __check('the dock button opens a panel with Shuffle, scope, Match shape, Keep and Clear', () => {
      const b = $('ffBtn'); if (!b || !b.closest('#elevToolDock')) throw new Error('no dock button');
      // 21.42: "I do not see button to fill from folder" (Jordan): a labelled button on the Art tab too.
      const a = $('ffArtBtn'); if (!a || !a.closest('[data-elevtabpane="art"]') || a.textContent.trim() !== 'Fill from folder') throw new Error('no labelled Fill from folder on the Art tab');
      _ffPool = POOL.slice(); openFillFromFolder();
      const p = $('ffPanel'); if (!p) throw new Error('no panel');
      if (p.hasAttribute('data-modal-backdrop') || p.classList.contains('frame-modal')) throw new Error('the panel is modal: the wall must stay usable');
      const t = p.textContent;
      ['Shuffle', 'Every wall', 'This wall', 'Match shape', 'Keep selected', 'Keep all', 'Clear', '7 pictures'].forEach(w => { if (t.indexOf(w) < 0) throw new Error('missing ' + w + ': ' + t); });
      openFillFromFolder(); if ($('ffPanel')) throw new Error('the button does not close it again');
    });
    await __check('a batch load takes a bad file quietly (onFail), with no modal per file', () => {
      let failed = null, modal = 0; const sm = showInfoModal; showInfoModal = () => { modal++; };
      try { processArtworkFile({ name: 'scan.tif', type: 'application/pdf', size: 10 }, () => {}, { onFail: (m) => { failed = m; } }); } finally { showInfoModal = sm; }
      if (!failed || modal) throw new Error('failed ' + !!failed + ', modals ' + modal);
    });
    window.__done = true;
  `;
  const quiet = console.error; console.error = () => {};
  try { window.eval('(async () => {\n' + src + '\n' + testBlock + '\n})()'); } catch (e) { console.error = quiet; console.error('LOAD/RUN FAILED:', e.message); process.exit(1); }
  for (let i = 0; i < 100 && !window.__done; i++) await new Promise(r => setTimeout(r, 50));
  console.error = quiet;
  const all = window.__testResults || [];
  const bad = all.filter(r => !r.ok);
  all.forEach(r => console.log((r.ok ? 'OK:  ' : 'FAIL:') + ' ' + r.label + (r.ok ? '' : ' -> ' + r.err)));
  console.log('\n--- Summary ---');
  console.log(bad.length || !all.length ? bad.length + ' FAILURES' : 'ALL PASSED (' + all.length + ')');
  process.exit(bad.length || !all.length ? 1 : 0);
})();
