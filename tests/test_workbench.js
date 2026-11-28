// 21.02: THE PROJECT TAB WORKBENCH. "I feel like I'm not utilizing this page better, like the
// preview is just showing what is on the pages in the deck studio. Maybe it can be more
// educational, or informative how to use all the different settings for the automated pages.
// I imagined it a place you would set up the style you want your presentation to look ...
// more like a work bench area" (Jordan).
//   - Style at a glance: every type slot in its own face, size and colour.
//   - Automated pages: spec, group, breaker, install, floorplan, frames, each drawn large with
//     numbered tags; a number is a setting, carried by that setting on the left too.
//   - A tag goes to its setting; tag and its "What shapes this page" line light together.
//   - 21.03: every tab draws the sample project (test_workbench_sample.js); the install /
//     breaker thumbnail-or-sketch checks became "dimmed, says how to get one, Open page goes
//     to the real one", because the bench no longer shows the deck's own page.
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
  window.HTMLElement.prototype.scrollIntoView = function () {};
  global.window = window; global.document = window.document; global.navigator = window.navigator;
  const testBlock = `
    window.__testResults = [];
    const __check = (label, fn) => { try { fn(); window.__testResults.push({ label, ok: true }); } catch (e) { window.__testResults.push({ label, ok: false, err: e.message }); } };
    window.__run = (async () => {
      _autosaveToldUser = true; scheduleAutosave = () => {}; pushHistory = () => {};
      renderDeckPageCanvas = async () => null; _dsBrandFontsReady = async () => {};
      dashProjectData = [];
      const proj = document.getElementById('dsTabProject');
      try { openDeckStudio('project'); } catch (e) {}
      const $ = (id) => document.getElementById(id);
      __check('EXACT ASK: the preview column is a workbench: style, then the automated pages', () => {
        if (!$('wbStyle') || !$('dsProjPrevTabs') || !$('wbShapes')) throw new Error('workbench parts missing');
        const tabs = Array.from($('dsProjPrevTabs').querySelectorAll('.frame-tab')).map(b => b.textContent).join('|');
        if (tabs !== 'Spec page|Group A/B/C|Elevation breaker|Install guide|Floorplan|Frames') throw new Error('tabs: ' + tabs);
        if (tabs.indexOf('Cover') >= 0 || tabs.indexOf('Thank You') >= 0) throw new Error('hand-made pages are still previewed');
      });
      await _dsRenderCoverPreview();
      __check('EXACT ASK: style at a glance shows each type slot in its face, size and colour', () => {
        const rows = $('wbStyle').querySelectorAll('.wb-type-row');
        if (rows.length !== 5) throw new Error(rows.length + ' type rows');
        const t = rows[0].querySelector('.wb-type-smp');
        if (t.style.fontFamily.indexOf(_fontLabel(_titleStyle().font, 'display')) < 0) throw new Error('title face: ' + t.style.fontFamily);
        if (rows[0].textContent.indexOf(_titleStyle().size + 'pt') < 0) throw new Error('no title size');
      });
      __check('a Type defaults change shows on the bench', () => {
        editorialContent.titleStyle = Object.assign({}, _titleStyle(), { color: '#ff0000', size: 40 });
        _wbStyleInto();
        const r = $('wbStyle').querySelector('.wb-type-row');
        if (r.querySelector('.wb-type-smp').style.color !== 'rgb(255, 0, 0)' || r.textContent.indexOf('40pt') < 0) throw new Error(r.textContent + ' ' + r.querySelector('.wb-type-smp').style.color);
      });
      __check('EXACT ASK: the page carries numbered tags, each a real setting, listed under it', () => {
        const tags = $('wbTags').querySelectorAll('.wb-tag');
        if (tags.length < 5) throw new Error(tags.length + ' tags');
        tags.forEach(t => { if (!WB_SETTINGS[t.getAttribute('data-wb-tag')]) throw new Error('tag ' + t.textContent + ' names no setting'); });
        if ($('wbShapes').querySelectorAll('.wb-shape').length !== tags.length) throw new Error('list and tags differ');
      });
      __check('the numbers sit on the settings on the left too (1 to 5)', () => {
        [['dsProjType', 1], ['dsProjFooter', 2], ['projUnitsRow', 3], ['dsDeckModeRow', 4], ['projFrameFxBtn', 5]].forEach(([id, n]) => {
          const el = $(id); if (!el) throw new Error('no #' + id);
          const scope = id === 'dsDeckModeRow' ? el.parentNode : el;
          if (!scope.querySelector('.wb-num[data-wb-num="' + n + '"]')) throw new Error('#' + id + ' has no ' + n);
        });
      });
      __check('the badges survive the left column redrawing', () => {
        _dsRenderPresetBar(); _dsTypeDefaultsInto($('dsProjType'));
        if (!$('dsDeckModeRow').parentNode.querySelector('.wb-num[data-wb-num="4"]')) throw new Error('Spec pages lost its 4');
        if (!$('dsProjType').querySelector('.wb-num[data-wb-num="1"]')) throw new Error('Type defaults lost its 1');
        if ($('dsProjType').querySelectorAll(':scope > div:first-child > .wb-num').length !== 1) throw new Error('badge doubled');
      });
      __check('a tag goes to its setting, and lights its line', () => {
        const tag = Array.from($('wbTags').querySelectorAll('.wb-tag')).find(t => t.textContent === '4');
        tag.onmouseenter();
        const i = Array.from($('wbTags').children).indexOf(tag);
        if (!$('wbShapes').querySelector('[data-wb-i="' + i + '"]').classList.contains('lit')) throw new Error('line not lit');
        tag.onclick();
        if (!$('dsDeckModeRow').parentNode.classList.contains('ds-flash')) throw new Error('Spec pages did not flash');
      });
      let __drew = [];
      _wbRenderSample = async (key) => { __drew.push(key); return { canvas: null, marks: {} }; };
      _dsSelectPreviewTab('install'); await _dsRenderCoverPreview();
      __check('an install guide not in the deck is dimmed, drawn on the sample, and says how to get one', () => {
        if (__drew.indexOf('install') < 0) throw new Error('the install tab did not draw the sample: ' + __drew.join());
        const t = Array.from($('dsProjPrevTabs').querySelectorAll('.frame-tab')).find(b => b.textContent === 'Install guide');
        if (!t || !t.classList.contains('wb-off')) throw new Error('not dimmed');
        if ($('dsProjPrevCap').textContent.indexOf('Install guide under Spec pages') < 0) throw new Error('caption: ' + $('dsProjPrevCap').textContent);
        if ($('dsProjCoverPrev').querySelector('.wb-sketch')) throw new Error('the blocky sketch is back');
      });
      const real = _deckPageList;
      const d = { kind: 'spec', type: 'install', _install: true, _groupKey: 'ART.2', _ovKey: 'elevgrp:ART.2', title: 'ART.2', elev: { frames: [] }, row: {} };
      _deckPageList = () => [d];
      __drew = [];
      _dsSelectPreviewTab('breaker'); await _dsRenderCoverPreview();
      __check('a deck WITH a breaker still sees the sample, lit, and Open page goes to its own', () => {
        if (__drew.indexOf('breaker') < 0) throw new Error('drew ' + __drew.join());
        const t = Array.from($('dsProjPrevTabs').querySelectorAll('.frame-tab')).find(b => b.textContent === 'Elevation breaker');
        if (!t || t.classList.contains('wb-off')) throw new Error('a breaker in the deck left its tab dimmed');
        if ($('dsProjPrevCap').textContent.indexOf('Your deck has 1') < 0) throw new Error('caption: ' + $('dsProjPrevCap').textContent);
        let went = null; const r0 = _dsRestoreSel, t0 = _dsTab;
        _dsTab = () => {}; _dsRestoreSel = (k) => { went = k; };
        const sec = _dsPreviewSections().find(s => s.key === 'breaker');
        _wbOpenPage(sec);
        _dsRestoreSel = r0; _dsTab = t0;
        if (went !== _deckPageKey(d)) throw new Error('Open page went to ' + went);
      });
      _deckPageList = real;
    })();
  `;
  const quiet = console.error; console.error = () => {};
  try { window.eval(src + '\n' + testBlock); await window.__run; await new Promise(r => setTimeout(r, 20)); } catch (e) { console.error = quiet; console.error('LOAD/RUN FAILED:', e.message); process.exit(1); }
  console.error = quiet;
  const all = window.__testResults || [];
  const bad = all.filter(r => !r.ok);
  all.forEach(r => console.log((r.ok ? 'OK:  ' : 'FAIL:') + ' ' + r.label + (r.ok ? '' : ' -> ' + r.err)));
  console.log('\n--- Summary ---');
  console.log(bad.length ? bad.length + ' FAILURES' : 'ALL PASSED (' + all.length + ')');
  process.exit(bad.length ? 1 : 0);
})();
