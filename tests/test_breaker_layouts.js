// 20.97: A BREAKER PAGE SHOWS WHAT IT CAN BE. "I'm on the elevation breaker page, and think
// this page can have a lot of potential ... I'm not sure if the potential is clear. Elevation
// notes is a lot but it's not clear where they can go. Maybe having a preview of all the
// different layouts you can have with this page would be useful. The combo of elevations
// with the plan, the combo with the plan and notes and dims" (Jordan).
// (1) The breaker's Layout dropdown is a gallery of sketched layouts; each card is a recipe
//     over the existing settings (variant, legend, notes, noteSide).
// (2) A layout may leave the notes off (`notes`, breaker slot `breakerNotes`) without
//     unticking the deck's list; a layout with notes on a deck with none ticks two.
// (3) EXACT BUG found on the way: a change in this panel left the page on "Updating this
//     elevation drawing..." because the rail's thumbnail job (which forbids captures while
//     it runs) was queued in the same breath as the centre's render. The panel now builds
//     the page the way the auto-refresh does (_dsQueuePreview).
const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');

(async () => {
  const root = path.join(__dirname, '..');
  const src = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  const htmlSrc = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const dom = new JSDOM(htmlSrc, { url: 'https://example.com/', pretendToBeVisual: true, runScripts: 'outside-only' });
  const { window } = dom;
  window.HTMLCanvasElement.prototype.getContext = () => ({ scale(){}, fillRect(){}, drawImage(){}, measureText:(s)=>({width:(s||'').length*6}), fill(){}, stroke(){}, beginPath(){}, moveTo(){}, lineTo(){}, arc(){}, closePath(){}, save(){}, restore(){}, setLineDash(){}, getImageData:()=>({data:new Uint8ClampedArray(4)}), putImageData(){}, translate(){}, rotate(){}, fillText(){}, strokeText(){}, clip(){}, rect(){}, setTransform(){}, resetTransform(){} });
  window.HTMLCanvasElement.prototype.toDataURL = () => 'data:image/png;base64,AAAA';
  window.fetch = () => Promise.reject(new Error('no network in test'));
  global.window = window; global.document = window.document; global.navigator = window.navigator;
  window.__src = src;

  const block = `
    _autosaveToldUser = true;
    scheduleAutosave = () => {};
    const KEY = 'elevgrp:ART.2';
    window.__seed = (ig, notes) => {
      elevations = [{ id: 'w1', name: 'LOBBY', wallW: 144, wallH: 108, frames: [{ id: 'ART.2A', letter: 'A', x: 40, y: 40, w: 20, h: 26, active: true, dimTo: [] }] }];
      dashProjectData = [{ id: 'ART.2A', location: 'LOBBY', level: 0, extW: 20, extH: 26 }];
      floorplanLevels = [];
      editorialContent.installGuide = ig || {};
      editorialContent.installNotes = { keys: notes || {}, list: [], edits: {} };
      editorialContent.pageFooters = {};
    };
    window.__render = async () => {
      _igNoCapture = false; for (const k in _igCapCache) delete _igCapCache[k];
      _captureElevWithGuides = async () => ({ dataUrl: 'data:image/jpeg;base64,AAAA', w: 1400, h: 1050, vec: [], floorFrac: 0.97, wallRightFrac: 0.995 });
      const rec = new CanvasPdfRec(936, 540);
      const texts = [];
      const oText = rec.text;
      rec.text = function (s, x, y) { texts.push(Array.isArray(s) ? s.join(' ') : String(s)); return oText.apply(this, arguments); };
      _curFooter = _resolveFooter('spec:' + KEY);
      await _drawInstallGuidePage(rec, {}, 1, { location: '', code: '', version: '' }, Object.assign({}, elevations[0], { _idx: 0, _ovKey: KEY }), { PW: 936, PH: 540, M: 40 });
      return texts.join(' | ');
    };
    window.__calls = { queued: 0, thumb: 0 };
    _dsRenderTools = () => {}; _dsRenderCenter = () => {}; _dsElevGuidesInto = () => {}; _dsPageElevIdx = () => 0;
    _dsPriorityRerender = () => { window.__calls.thumb++; };
    _dsQueuePreview = () => { window.__calls.queued++; };
    window.__panel = (breaker) => {
      const body = document.createElement('div'); document.body.appendChild(body);
      if (breaker) _dsInstallGuideControls(body, { kind: 'spec', _install: true, _groupKey: 'ART.2', _ovKey: KEY, title: 'ART.2ABC' }, { variants: 'breaker' });
      else _dsInstallGuideControls(body, { kind: 'spec', _install: true, _ovKey: 'ig:LOBBY', title: 'LOBBY' });
      return body;
    };
    window.__cfg = () => _igCfg(KEY);
    window.__ig = () => editorialContent.installGuide;
    window.__keys = () => editorialContent.installNotes.keys;
    window.__lines = () => _installNoteLines(elevations[0]);
  `;
  window.eval(src + '\n' + block);
  const results = [];
  const check = async (label, fn) => { try { await fn(); results.push({ label, ok: true }); } catch (e) { results.push({ label, ok: false, err: e.message }); } };
  const card = (p, k) => { const b = p.querySelector('[data-ig-layout="' + k + '"]'); if (!b) throw new Error('no ' + k + ' card'); return b; };
  const lit = (p) => Array.from(p.querySelectorAll('.ig-layout.active')).map(b => b.getAttribute('data-ig-layout')).join();

  await check('EXACT ASK: a breaker page offers its layouts as pictures: plan, legend, notes on either side, full width', async () => {
    window.__seed({});
    const p = window.__panel(true);
    const keys = Array.from(p.querySelectorAll('[data-ig-layout]')).map(b => b.getAttribute('data-ig-layout'));
    ['elev', 'legend', 'plan', 'legendPlan', 'notes', 'notesRight', 'sheet', 'wide'].forEach(k => { if (keys.indexOf(k) < 0) throw new Error('missing ' + k + ': ' + keys.join()); });
    keys.forEach(k => { if (!card(p, k).querySelector('svg')) throw new Error(k + ' has no sketch'); });
    if (p.querySelector('#igLayoutSel')) throw new Error('the dropdown is still there beside the gallery');
    if (lit(p) !== 'elev') throw new Error('a new deck should light Elevation, lit: ' + lit(p));
    p.remove();
  });

  await check('the sketches differ by what the layout holds (notes, plan, legend)', async () => {
    window.__seed({});
    const p = window.__panel(true);
    const red = (k) => card(p, k).innerHTML.indexOf('#c0392b') >= 0;   // the note heading
    const planDot = (k) => card(p, k).innerHTML.indexOf('<circle') >= 0;
    if (red('elev') || !red('notes') || !red('notesRight') || !red('sheet')) throw new Error('notes drawn on the wrong cards');
    if (planDot('elev') || !planDot('plan') || !planDot('sheet') || planDot('wide')) throw new Error('plan drawn on the wrong cards');
    p.remove();
  });

  await check('install-guide pages keep their Layout dropdown', async () => {
    window.__seed({});
    const p = window.__panel(false);
    if (!p.querySelector('#igLayoutSel') || p.querySelector('#igLayoutGallery')) throw new Error('install page lost its dropdown');
    p.remove();
  });

  await check('EXACT ASK: Full sheet puts legend, notes and plan on every breaker, and lights its card', async () => {
    window.__seed({}, { verify: true });
    let p = window.__panel(true);
    card(p, 'sheet').onclick();
    const g = window.__ig();
    if (g.breakerVariant !== 'elevPlan' || g.breakerLegend !== true || g.breakerNotes !== true || g.breakerNoteSide !== 'left') throw new Error(JSON.stringify(g));
    if (g.variant || g.legend) throw new Error('wrote the install-guide slots: ' + JSON.stringify(g));
    p.remove(); p = window.__panel(true);
    if (lit(p) !== 'sheet') throw new Error('lit: ' + lit(p));
    p.remove();
  });

  await check('a layout with notes on a deck with none ticks the two every hang needs; one with notes leaves them be', async () => {
    window.__seed({}, {});
    let p = window.__panel(true);
    card(p, 'notes').onclick();
    const k = window.__keys();
    if (!k.aff || !k.verify) throw new Error('no notes added: ' + JSON.stringify(k));
    p.remove();
    window.__seed({}, { level: true });
    p = window.__panel(true);
    card(p, 'notesRight').onclick();
    if (JSON.stringify(window.__keys()) !== '{"level":true}') throw new Error('changed a list that had notes: ' + JSON.stringify(window.__keys()));
    if (window.__cfg().noteSide !== 'right') throw new Error('side ' + window.__cfg().noteSide);
    p.remove();
  });

  await check('EXACT ASK: a layout without notes prints none, and the deck list stays ticked', async () => {
    window.__seed({}, { verify: true });
    let t = await window.__render();
    if (t.indexOf('INSTALLATION NOTE') < 0) throw new Error('the seeded page printed no notes to begin with');
    const p = window.__panel(true);
    card(p, 'plan').onclick();
    p.remove();
    if (!window.__keys().verify) throw new Error('unticked the deck list');
    t = await window.__render();
    if (t.indexOf('INSTALLATION NOTE') >= 0) throw new Error('notes printed on a layout without notes');
    window.__ig().breakerNotes = true;
    t = await window.__render();
    if (t.indexOf('INSTALLATION NOTE') < 0) throw new Error('notes did not come back');
  });

  await check('This page only keeps the layout on this page', async () => {
    window.__seed({}, { verify: true });
    const p = window.__panel(true);
    Array.from(p.querySelectorAll('button')).find(b => b.textContent === 'This page only').click();
    card(p, 'elev').onclick();
    const g = window.__ig();
    if (!g.perPage || !g.perPage['elevgrp:ART.2'] || g.perPage['elevgrp:ART.2'].notes !== false) throw new Error(JSON.stringify(g));
    if (g.breakerNotes !== undefined) throw new Error('written to every breaker');
    p.remove();
  });

  await check('EXACT BUG: a change here builds the page (capture first), never racing the rail no-capture job', async () => {
    window.__seed({}, {});
    window.__calls.queued = 0; window.__calls.thumb = 0;
    const p = window.__panel(true);
    card(p, 'legend').onclick();
    p.remove();
    if (window.__calls.queued !== 1) throw new Error('page build not queued: ' + window.__calls.queued);
    if (window.__calls.thumb) throw new Error('the rail thumbnail was queued alongside the centre render');
    const S = window.__src;
    if (S.indexOf('_dsRenderTools(); _dsRenderCenter(); _dsPriorityRerender(desc);') >= 0) throw new Error('a panel control still queues the racing thumbnail');
  });

  await check('notes are gated at every note box in the drawer', async () => {
    const S = window.__src;
    const i = S.indexOf('async function _drawInstallGuidePage');
    const body = S.slice(i, S.indexOf('\n}\n', i));
    const calls = body.split('_installNoteBoxH(').length - 1;
    if (calls !== 3) throw new Error(calls + ' note boxes');
    if (body.indexOf('const _igNoteLeft = !_igWide && _igNotesOn') < 0 || (body.split('_igNotesOn ? _installNoteBoxH(').length - 1) !== 2) throw new Error('a note box ignores the layout');
  });

  results.forEach(r => console.log((r.ok ? 'PASS: ' : 'FAIL: ') + r.label + (r.ok ? '' : ' -- ' + r.err)));
  const failed = results.filter(r => !r.ok);
  if (failed.length) { console.log(failed.length + ' FAILURE(S)'); process.exit(1); }
  console.log('ALL PASSED (' + results.length + ')');
  process.exit(0);
})();
