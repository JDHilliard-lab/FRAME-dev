// 21.35: "The elevation breaker pages seem a little confusing ... they seem to be controlled by the
// spec pages, and it can be triggered for the entire project. Also the Breaker page side panel is
// kind of long too, and needs scrolling" (Jordan). The breaker page's panel now leads with its own
// on/off switch (This set only / Every set), Applies to is one line, the sliders fold into Sizes,
// and Edit wall / Print wall finish / Layout guides sit under Wall at the bottom. The spec page's
// switch links to the breaker page.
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
  window.HTMLCanvasElement.prototype.getContext = () => null;
  window.fetch = () => Promise.reject(new Error('no network in test'));
  global.window = window; global.document = window.document; global.navigator = window.navigator;
  const testBlock = `
    window.__r = [];
    const __check = (label, fn) => { try { fn(); window.__r.push({ label, ok: true }); } catch (e) { window.__r.push({ label, ok: false, err: e.message }); } };
    _autosaveToldUser = true; scheduleAutosave = () => {}; pushHistory = () => {};
    const KEY = 'elevgrp:ART.2';
    elevations = [{ id: 'w1', name: 'LOBBY', wallW: 144, wallH: 108, frames: [{ id: 'ART.2A', letter: 'A', x: 40, y: 40, w: 20, h: 26, active: true, dimTo: [] }] }];
    currentElevIndex = 0; elevFrames = elevations[0].frames;
    dashProjectData = [{ id: 'ART.2A', location: 'LOBBY', level: 0, extW: 20, extH: 26 }];
    editorialContent.installGuide = {}; editorialContent.installNotes = { keys: {}, list: [], edits: {} };
    _dsRenderCenter = () => {}; _dsQueuePreview = () => {}; _dsPageElevIdx = () => 0;
    _dsElevGuidesInto = (p) => { const d = document.createElement('div'); d.id = 'fakeGuides'; p.appendChild(d); };
    const desc = { kind: 'spec', _install: true, _groupKey: 'ART.2', _ovKey: KEY, title: 'ART.2ABC' };
    const extra = document.createElement('div'); extra.id = 'fakeFinish';
    const b = document.createElement('div'); document.body.appendChild(b);
    _dsInstallGuideControls(b, desc, { variants: 'breaker', wallExtra: extra });
    const kids = Array.from(b.children);
    const at = (el) => { let n = el; while (n && n.parentNode !== b) n = n.parentNode; return kids.indexOf(n); };

    __check('Applies to is one line: the scope buttons sit inside its label', () => {
      const row = b.querySelector('#igScopeRow');
      if (!row) throw new Error('no scope row');
      if (row.parentNode.firstChild.nodeValue !== 'Applies to') throw new Error('not beside Applies to');
      const t = Array.from(row.children).map(x => x.textContent).join('|');
      if (t !== 'All breakers|This page') throw new Error(t);
    });
    __check('EXACT ASK: the sliders fold into Sizes, shut by default', () => {
      const f = b.querySelector('#igSizesFold');
      if (!f || f.tagName !== 'DETAILS' || f.open) throw new Error('not a closed fold');
      const lbls = Array.from(f.querySelectorAll('.ig-slider-lbl')).map(x => x.textContent);
      if (lbls.indexOf('Number size') < 0) throw new Error('Number size not in Sizes: ' + lbls.join('|'));
      const outside = Array.from(b.querySelectorAll('.ig-slider-lbl')).filter(x => !f.contains(x));
      if (outside.length) throw new Error('a slider outside Sizes: ' + outside.map(x => x.textContent).join('|'));
    });
    __check('Edit wall, Print wall finish and the guides sit under Wall, after the notes', () => {
      const guides = b.querySelector('#fakeGuides'), fin = b.querySelector('#fakeFinish'), notes = b.querySelector('#igNotesFold');
      const edit = Array.from(b.querySelectorAll('button')).find(x => (x.textContent || '').indexOf('Edit LOBBY') === 0);
      if (!guides || !fin || !edit) throw new Error('missing a wall control');
      if (!(at(notes) < at(fin) && at(fin) < at(guides) && at(guides) <= at(edit))) throw new Error('order: notes ' + at(notes) + ' finish ' + at(fin) + ' guides ' + at(guides) + ' edit ' + at(edit));
      if (at(b.querySelector('#igLayoutSel')) > at(notes)) throw new Error('Layout fell below the notes');
    });
    // 21.38: install-guide wall pages take the same layout; their scope row keeps its own two buttons.
    __check('21.38: an install-guide page gets Sizes and Wall too, and keeps its scope row', () => {
      const b2 = document.createElement('div'); document.body.appendChild(b2);
      _dsInstallGuideControls(b2, { kind: 'spec', _install: true, _manual: true, _ovKey: 'ig:LOBBY', title: 'LOBBY' }, {});
      if (!b2.querySelector('#igSizesFold')) throw new Error('no Sizes fold on an install page');
      if (b2.firstChild.id === 'fakeGuides') throw new Error('guides still lead the install panel');
      const t = Array.from(b2.querySelectorAll('button')).map(x => x.textContent);
      if (t.indexOf('All install pages') < 0 || t.indexOf('This page only') < 0) throw new Error('install scope changed: ' + t.join('|'));
      b2.remove();
    });
    __check('21.38: a close-up page keeps its guides and Edit (nothing parked for a Wall block it never reaches)', () => {
      const b3 = document.createElement('div'); document.body.appendChild(b3);
      try { _dsInstallGuideControls(b3, { kind: 'spec', _install: true, _ovKey: 'elev:w1', title: 'LOBBY', _igCloses: 1, _igClose: 0 }, {}); } catch (e) {}
      if (!b3.querySelector('#fakeGuides')) throw new Error('the close-up page lost its guides');
      b3.remove();
    });
    __check('EXACT ASK: the breaker page panel itself has the on/off switch', () => {
      const S = window.__appSrc;
      const a = S.indexOf('if (desc._install && !desc._manual) {', S.indexOf('A BREAKER PAGE GETS ONLY ITS OWN PART'));
      const body = S.slice(a, S.indexOf('_dsMoveAppearanceToEnd(t);', a));
      if (body.indexOf("_dsUnitPagesInto(head, desc, { breaker: true })") < 0) throw new Error('no breaker switch on the breaker page');
    });
    __check('the spec page switch links to its breaker page', () => {
      const S = window.__appSrc;
      const a = S.indexOf('function _dsUnitPagesInto('), z = S.indexOf('function _setUnitBreakerScope(', a);
      if (S.slice(a, z).indexOf('Go to breaker page') < 0) throw new Error('no link');
    });
  `;
  window.__appSrc = src;
  const quietErr = console.error; console.error = () => {};
  try { window.eval(src + '\n' + testBlock); } catch (e) { console.error = quietErr; console.error('LOAD FAILED:', e.message); process.exit(1); }
  console.error = quietErr;
  let fail = 0; const all = window.__r || [];
  all.forEach(r => { if (r.ok) console.log('OK:   ' + r.label); else { fail++; console.log('FAIL: ' + r.label + ' -> ' + r.err); } });
  console.log('\n--- Summary ---');
  console.log(fail ? fail + ' FAILURES' : 'ALL PASSED (' + all.length + ')');
  process.exit(fail || !all.length ? 1 : 0);
})();
