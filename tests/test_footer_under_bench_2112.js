// 21.12: FOOTER & BRANDING UNDER THE WORKBENCH. "maybe would put the footer studio logo, client logo,
// and copyright line under the page so then everything fits on the page with out having to scroll
// down" (Jordan). Also: the sample page lost its right-hand edge (100% wide PLUS its border, clipped
// by the stage area), fixed with box-sizing.
// (harness copied from test_workbench.js)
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
      try { openDeckStudio('project'); } catch (e) {}
      const $ = (id) => document.getElementById(id);
      __check('EXACT ASK: Footer & branding sits in the workbench column, after the bench, not in the settings column', () => {
        const fb = $('dsProjFooter'), col = $('dsProjRight');
        if (!fb || !col) throw new Error('missing');
        if (fb.parentNode !== col) throw new Error('parent is ' + (fb.parentNode && fb.parentNode.id));
        if (col.lastElementChild !== fb) throw new Error('not last in the column');
        if ($('dsProjPreset') && $('dsProjPreset').contains(fb)) throw new Error('still in the settings column');
        if (!fb.classList.contains('wb-foot')) throw new Error('no wb-foot class');
      });
      __check('its three parts are three cells: studio logo, client logo, copyright', () => {
        const cells = $('dsProjFooter').querySelectorAll('.ds-foot-cells > .ds-foot-cell');
        if (cells.length !== 3) throw new Error(cells.length + ' cells');
        if (cells[0].textContent.indexOf('Studio logo') < 0) throw new Error('cell 1: ' + cells[0].textContent);
        if (cells[1].textContent.indexOf('Client logo') < 0) throw new Error('cell 2: ' + cells[1].textContent);
        if (!cells[2].querySelector('input[type=text]') || cells[2].textContent.indexOf('Copyright') < 0) throw new Error('cell 3');
      });
      __check('a redraw keeps it in place and the 2 badge still lands on it', () => {
        _dsDeckFooterInto($('dsProjFooter')); _wbNumberSettings();
        if ($('dsProjFooter').parentNode !== $('dsProjRight')) throw new Error('moved');
        if (!$('dsProjFooter').querySelector('.wb-num')) throw new Error('no badge');
        if ($('dsProjFooter').querySelectorAll('.ds-foot-cell').length !== 3) throw new Error('cells after redraw');
      });
      __check('EXACT BUG: the sample page box includes its border in its width', () => {
        const h = $('dsProjCoverPrev');
        if (h.style.boxSizing !== 'border-box') throw new Error(h.getAttribute('style'));
      });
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
