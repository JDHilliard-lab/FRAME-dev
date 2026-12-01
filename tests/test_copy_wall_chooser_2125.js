// 21.25: "make it more clear what it does, and which modes its a part of. Maybe a pop up window
// making you assign it a function" (Jordan, of the copy icon beside the wall name). One icon did a
// layout variation on a plain wall, an art option on a mockup and another image set on an option,
// and said none of it. Now the button names its job per mode and opens openCopyWallChooser, which
// lists only the jobs that fit the wall; duplicateCurrentElevation(kind) does the work.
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
    const quiet = (fn) => { try { fn(); } catch (e) {} };
    const slot = (id, letter, x) => ({ id: id, letter: letter, w: 24, h: 24, x: x, y: 48, fW: 1.25, fType: 'color', fColor: '#1a1a1a',
      product: 'Framed Art', artworkUrl: '', artworkFile: '', imageCode: '', active: true, dimTo: [],
      distToggles: { ceiling: false, floor: false, left: false, right: false } });
    const row = (id) => ({ id: id, qty: 0, product: 'Framed Art', extW: 24, extH: 24, level: '0', artworkUrl: '', artworkFile: '', imageCode: '' });
    const build = (master) => {
      elevations.length = 0; dashProjectData.length = 0;
      dashProjectData.push(row('ART-1A')); dashProjectData.push(row('ART-1B'));
      elevations.push({ id: _elevNewId(), name: 'ART-1', wallW: 185, wallH: 108, personPos: { x: -60 },
        catalogueMaster: !!master, frames: [slot('ART-1A', 'A', 60), slot('ART-1B', 'B', 92)] });
      currentElevIndex = 0; currentView = 'elevation';
      recalculateDashboardQuantities();
      return elevations[0];
    };
    const chooser = () => document.querySelector('.copy-wall-chooser');
    const kinds = () => Array.from(chooser().querySelectorAll('.cat-kind')).map(b => b.getAttribute('data-kind')).join(',');
    const closeAll = () => document.querySelectorAll('.frame-modal.fm-nested').forEach(m => m.remove());

    __check('EXACT ASK: the button opens a chooser instead of copying straight away', () => {
      build(false);
      const btn = document.getElementById('dupElevBtn');
      if ((btn.getAttribute('onclick') || '').indexOf('openCopyWallChooser') < 0) throw new Error('onclick is ' + btn.getAttribute('onclick'));
      quiet(() => btn.click());
      openCopyWallChooser();
      if (!chooser()) throw new Error('no chooser');
      if (elevations.length !== 1) throw new Error('a wall was copied before anything was chosen');
      closeAll();
    });
    __check('EXACT ASK: the button names its mode, plain wall vs mockup vs option', () => {
      build(false); _syncCatalogueBtn();
      const lab = () => document.querySelector('#dupElevBtn .dup-lbl').textContent;
      if (lab() !== 'Copy wall') throw new Error('plain wall reads ' + lab());
      build(true); _syncCatalogueBtn();
      if (lab() !== '+ Option') throw new Error('mockup reads ' + lab());
      quiet(() => duplicateCurrentElevation()); currentElevIndex = 1; _syncCatalogueBtn();
      if (lab() !== 'Copy option') throw new Error('option reads ' + lab());
    });
    __check('each mode lists only its own jobs and says which mode it is', () => {
      build(false); openCopyWallChooser();
      if (kinds() !== 'variation,again,catalogue') throw new Error('plain: ' + kinds());
      if (chooser().querySelector('.copy-wall-mode').textContent.indexOf('Normal wall') !== 0) throw new Error('mode line: ' + chooser().querySelector('.copy-wall-mode').textContent);
      closeAll();
      build(true); openCopyWallChooser();
      if (kinds() !== 'option,more') throw new Error('mockup: ' + kinds());
      if (chooser().querySelector('.copy-wall-mode').textContent.indexOf('Catalogue mockup') !== 0) throw new Error('mockup mode line');
      closeAll();
      quiet(() => duplicateCurrentElevation()); currentElevIndex = 1; openCopyWallChooser();
      if (kinds() !== 'carry,emptyOption,more') throw new Error('option: ' + kinds());
      closeAll();
    });
    __check('Layout variation (the default) copies with quantities unchanged', () => {
      build(false); openCopyWallChooser();
      chooser().querySelector('.action-btn:not(.btn-secondary)').click();
      if (elevations.length !== 2 || !elevations[1].isVariation) throw new Error('no variation made');
      if (dashProjectData[0].qty !== 1) throw new Error('qty ' + dashProjectData[0].qty);
    });
    __check('Same art at another location counts toward quantities', () => {
      build(false); openCopyWallChooser();
      chooser().querySelector('[data-kind="again"]').click();
      chooser().querySelector('.action-btn:not(.btn-secondary)').click();
      const c = elevations[1];
      if (!c || c.isVariation || c.variationOfId) throw new Error('copy is still a variation');
      if (c.id === elevations[0].id) throw new Error('copy kept the source id');
      if (dashProjectData[0].qty !== 2 || dashProjectData[1].qty !== 2) throw new Error('qty ' + dashProjectData[0].qty + '/' + dashProjectData[1].qty);
    });
    __check('Start catalogue options turns the wall into a mockup with options 1 and 2', () => {
      build(false); dashProjectData[0].artworkUrl = 'data:image/png;base64,AA';
      quiet(() => duplicateCurrentElevation('catalogue'));
      if (!_isCatalogueMaster(elevations[0])) throw new Error('not a mockup');
      const opts = _catOptionsOf(elevations[0]);
      if (opts.length !== 2) throw new Error(opts.length + ' options');
    });
    __check('an option offers an EMPTY image set as well as one carrying its pictures', () => {
      build(true); quiet(() => duplicateCurrentElevation());
      currentElevIndex = 1;
      quiet(() => duplicateCurrentElevation('emptyOption'));
      const opts = _catOptionsOf(elevations[0]);
      if (opts.length !== 2) throw new Error(opts.length + ' options');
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
