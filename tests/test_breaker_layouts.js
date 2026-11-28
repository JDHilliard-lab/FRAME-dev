// 20.97 / 21.00: WHAT A BREAKER PAGE CAN SHOW. "I'm not sure if the potential is clear ...
// Maybe having a preview of all the different layouts you can have with this page" (Jordan).
// 20.97 answered with eight picture buttons in the panel; then "I wanted this more of an
// overview of what you could do, not actual buttons, I think this does the opposite of
// cleaning up the UI and adds to the clutter". So:
// (1) The panel keeps its one Layout dropdown; a "See all layouts" link opens a READ-ONLY
//     sheet: a sketch per arrangement, the controls that make it, the current one marked.
// (2) EXACT BUG found on the way (20.97): a change in this panel left the page on "Updating
//     this elevation drawing..." because the rail's thumbnail job (which forbids captures
//     while it runs) was queued in the same breath as the centre's render. The panel now
//     builds the page the way the auto-refresh does (_dsQueuePreview).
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
    window.__ig = () => editorialContent.installGuide;
  `;
  window.eval(src + '\n' + block);
  const results = [];
  const check = async (label, fn) => { try { await fn(); results.push({ label, ok: true }); } catch (e) { results.push({ label, ok: false, err: e.message }); } };
  const doc = window.document;
  const open = (p) => { p.querySelector('#igLayoutsLink').onclick(); return doc.getElementById('igLayoutOverview'); };

  await check('EXACT ASK: the panel is not cluttered: one Layout dropdown and a link, no picture buttons', async () => {
    window.__seed({});
    const p = window.__panel(true);
    if (!p.querySelector('#igLayoutSel')) throw new Error('no Layout dropdown');
    if (!p.querySelector('#igLayoutsLink')) throw new Error('no See all layouts link');
    if (p.querySelector('[data-ig-layout]')) throw new Error('layout pictures are back in the panel');
    p.remove();
  });

  await check('EXACT ASK: the link opens an overview of every arrangement: plan, legend, notes either side, full width', async () => {
    window.__seed({});
    const p = window.__panel(true);
    const m = open(p);
    if (!m) throw new Error('no overview opened');
    const keys = Array.from(m.querySelectorAll('[data-ig-layout]')).map(b => b.getAttribute('data-ig-layout'));
    ['elev', 'legend', 'plan', 'legendPlan', 'notes', 'notesRight', 'sheet', 'wide'].forEach(k => { if (keys.indexOf(k) < 0) throw new Error('missing ' + k + ': ' + keys.join()); });
    m.querySelectorAll('[data-ig-layout]').forEach(it => {
      if (!it.querySelector('svg')) throw new Error(it.getAttribute('data-ig-layout') + ' has no sketch');
      if (!it.querySelector('figcaption span').textContent.trim()) throw new Error(it.getAttribute('data-ig-layout') + ' does not say how');
    });
    m.remove(); p.remove();
  });

  await check('the overview is read-only: no card is a button or changes a setting', async () => {
    window.__seed({});
    const before = JSON.stringify(window.__ig());
    const p = window.__panel(true);
    const m = open(p);
    m.querySelectorAll('[data-ig-layout]').forEach(it => {
      if (it.tagName === 'BUTTON' || it.onclick || it.querySelector('button')) throw new Error(it.getAttribute('data-ig-layout') + ' is clickable');
      it.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    });
    if (JSON.stringify(window.__ig()) !== before) throw new Error('a card changed the settings');
    if (m.querySelectorAll('button').length !== 1) throw new Error('more buttons than Close');
    m.querySelector('[data-modal-close]').onclick();
    if (doc.getElementById('igLayoutOverview')) throw new Error('Close left it open');
    p.remove();
  });

  await check('the page current arrangement is marked', async () => {
    window.__seed({ breakerVariant: 'elevPlan', breakerLegend: true }, { verify: true });
    const p = window.__panel(true);
    const m = open(p);
    const lit = Array.from(m.querySelectorAll('.ig-layout.active')).map(b => b.getAttribute('data-ig-layout')).join();
    if (lit !== 'sheet') throw new Error('marked: ' + lit);
    if (!m.querySelector('.ig-layout.active .ig-now')) throw new Error('no This page tag');
    m.remove(); p.remove();
  });

  await check('the sketches differ by what the layout holds (notes, plan)', async () => {
    window.__seed({});
    const p = window.__panel(true);
    const m = open(p);
    const html = (k) => m.querySelector('[data-ig-layout="' + k + '"]').innerHTML;
    const red = (k) => html(k).indexOf('#c0392b') >= 0, dot = (k) => html(k).indexOf('<circle') >= 0;
    if (red('elev') || !red('notes') || !red('notesRight') || !red('sheet')) throw new Error('notes drawn on the wrong sketches');
    if (dot('elev') || !dot('plan') || !dot('sheet') || dot('wide')) throw new Error('plan drawn on the wrong sketches');
    m.remove(); p.remove();
  });

  await check('install-guide pages keep their panel as it was (no overview link)', async () => {
    window.__seed({});
    const p = window.__panel(false);
    if (!p.querySelector('#igLayoutSel') || p.querySelector('#igLayoutsLink')) throw new Error('install panel changed');
    p.remove();
  });

  await check('EXACT BUG: a change here builds the page (capture first), never racing the rail no-capture job', async () => {
    window.__seed({});
    window.__calls.queued = 0; window.__calls.thumb = 0;
    const p = window.__panel(true);
    const s = p.querySelector('#igLayoutSel'); s.value = 'elevPlan'; s.onchange();
    p.remove();
    if (window.__ig().breakerVariant !== 'elevPlan') throw new Error('not written');
    if (window.__calls.queued !== 1) throw new Error('page build not queued: ' + window.__calls.queued);
    if (window.__calls.thumb) throw new Error('the rail thumbnail was queued alongside the centre render');
    if (window.__src.indexOf('_dsRenderTools(); _dsRenderCenter(); _dsPriorityRerender(desc);') >= 0) throw new Error('a panel control still queues the racing thumbnail');
  });

  results.forEach(r => console.log((r.ok ? 'PASS: ' : 'FAIL: ') + r.label + (r.ok ? '' : ' -- ' + r.err)));
  const failed = results.filter(r => !r.ok);
  if (failed.length) { console.log(failed.length + ' FAILURE(S)'); process.exit(1); }
  console.log('ALL PASSED (' + results.length + ')');
  process.exit(0);
})();
