// LAYOUT GUIDES PANEL, TIDIED (20.89).
//
// Asked: build the three cleanups for the Guides tab:
//   1. "My guides off" was a bright full-width bar, the loudest thing in the panel, and read
//      as "off" while lit. It is a Show switch on the Layout Guides header now, and G flips it.
//   2. Reset dimension positions was an all-caps full-width bar for a rare action. It is a
//      small icon on the Dimensions group row, and it toasts when it has run.
//   3. The This wall tick boxes came out in capitals (the global `label` rule uppercases),
//      unlike every other control. They are sentence case.
const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
(async () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  const htmlSrc = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, '..', 'style.css'), 'utf8');
  const dom = new JSDOM(htmlSrc, { url: 'https://example.com/', pretendToBeVisual: true, runScripts: 'outside-only' });
  const { window } = dom;
  window.HTMLCanvasElement.prototype.getContext = () => null;
  window.fetch = () => Promise.reject(new Error('no network in test'));
  global.window = window; global.document = window.document; global.navigator = window.navigator;
  window.__css = css;
  const testBlock = `
    window.__testResults = [];
    const __check = (label, fn) => { try { fn(); window.__testResults.push({ label, ok: true }); } catch (e) { window.__testResults.push({ label, ok: false, err: e.message }); } };
    _autosaveToldUser = true; scheduleAutosave = () => {}; pushHistory = () => {};
    const $ = (id) => document.getElementById(id);
    const pane = document.querySelector('.elev-tabpane[data-elevtabpane="guides"]');
    // Inline onclick only runs under runScripts 'dangerously', so run the attribute by hand
    // with an event that records whether the default (folding a <details>) was stopped.
    const fire = (el) => {
      const ev = { prevented: false, stopped: false, preventDefault() { this.prevented = true; }, stopPropagation() { this.stopped = true; } };
      (new Function('event', el.getAttribute('onclick'))).call(el, ev);
      return ev;
    };

    // 1. the Show switch
    __check('EXACT ASK: show / hide guides is a switch on the Layout Guides header, not a full-width bar', () => {
      const sw = $('myGuidesToggle');
      if (!sw) throw new Error('missing');
      const head = sw.closest('.section-title');
      if (!head || head.textContent.indexOf('Layout Guides') < 0) throw new Error('not on the Layout Guides header');
      if (sw.getAttribute('role') !== 'switch') throw new Error('not a switch');
      if (sw.classList.contains('action-btn')) throw new Error('still styled as a bar button');
      if (document.querySelector('.elev-guides-master')) throw new Error('the old bar row is back');
      if (sw.title.indexOf('(G)') < 0) throw new Error('tooltip does not name the shortcut');
    });
    __check('the switch shows the state and flips it', () => {
      const sw = $('myGuidesToggle');
      _elevGuidesAllSet(true); _elevGuidesMasterSync();
      if (sw.getAttribute('aria-checked') !== 'true') throw new Error('off while guides show');
      fire(sw);
      if (_elevAnyGuideOn()) throw new Error('click did not hide the guides');
      if (sw.getAttribute('aria-checked') !== 'false') throw new Error('still on after hiding');
      fire(sw);
      if (!_elevAnyGuideOn() || sw.getAttribute('aria-checked') !== 'true') throw new Error('click did not bring them back');
    });
    __check('G flips the guides in the elevation view; Ctrl+G does not', () => {
      document.querySelectorAll('.view-section, [id^="view-"]').forEach(v => { v.style.display = 'none'; });
      $('view-elevation').style.display = 'block';
      _elevGuidesAllSet(true); _elevGuidesMasterSync();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'g', bubbles: true }));
      if (_elevAnyGuideOn()) throw new Error('G did not hide the guides');
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'g', ctrlKey: true, bubbles: true }));
      if (_elevAnyGuideOn()) throw new Error('Ctrl+G (group) flipped the guides');
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'G', bubbles: true }));
      if (!_elevAnyGuideOn()) throw new Error('G did not bring them back');
    });
    __check('G is listed in the keyboard shortcuts', () => {
      const m = $('shortcutsModal');
      if (!m || m.textContent.indexOf('Show / hide layout guides') < 0) throw new Error('not in the shortcuts list');
    });

    // 2. Reset dimension positions
    __check('EXACT ASK: Reset dimension positions is an icon on the Dimensions row, not a bar', () => {
      const b = $('resetDimPosBtn');
      if (!b) throw new Error('missing');
      const sum = b.closest('summary');
      if (!sum || !sum.closest('details.lg-group[data-lg="dims"]')) throw new Error('not on the Dimensions row');
      if (b.textContent.trim()) throw new Error('still carries text: ' + b.textContent.trim());
      if (b.title.indexOf('Reset dimension positions') !== 0) throw new Error('tooltip lost its name');
    });
    __check('clicking it resets and does not fold the Dimensions group', () => {
      const d = document.querySelector('details.lg-group[data-lg="dims"]'); d.open = true;
      const w = elevations[currentElevIndex]; w.dimOffsets = { x: 5 }; w.hiddenDims = { y: true };
      const ev = fire($('resetDimPosBtn'));
      if (!ev.prevented) throw new Error('the click would fold the group (no preventDefault inside <summary>)');
      if (Object.keys(w.dimOffsets).length || Object.keys(w.hiddenDims).length) throw new Error('nothing was reset');
    });
    __check('the reset says it ran, since an icon gives no other sign', () => {
      let told = null; const was = _toast; _toast = (t) => { told = t; };
      try { fire($('resetDimPosBtn')); } finally { _toast = was; }
      if (!told || told.indexOf('reset') < 0) throw new Error('no toast');
    });
    __check('no full-width bar is left in the Guides pane', () => {
      const bars = [...pane.querySelectorAll('.action-btn')];
      if (bars.length) throw new Error('still there: ' + bars.map(b => b.id || b.textContent.trim()).join(', '));
    });

    // 3. sentence case
    __check('EXACT BUG: This wall tick boxes are not forced into capitals', () => {
      _elevWallGuidesSync();
      if (!document.querySelector('#elevWallGuides label.ewg-row')) throw new Error('fixture: no tick boxes drawn');
      const css = window.__css;
      const i = css.indexOf('.elev-wall-guides label.ewg-row {');
      if (i < 0) throw new Error('no rule for the tick-box labels');
      const rule = css.slice(i, css.indexOf('}', i));
      if (rule.indexOf('text-transform: none') < 0) throw new Error('the global label uppercase still applies: ' + rule);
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
