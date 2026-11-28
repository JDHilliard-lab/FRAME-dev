// 21.04: THE WORKBENCH ON ONE SCREEN. "can we come up with a solution so we do not have to
// scroll, everything can be seen in one place, especially when you are looking to reference
// the numbers" (Jordan). The bench stacked Style, How the pages connect, the page and then
// its numbered list, so the list was a scroll below the page it described.
//   - The page and its list are side by side in one grid (#wbBench); Style and How it
//     connects are views of the bench, hidden while Pages shows.
//   - _wbFit pins the bench to the Project tab's visible height and fits the page, at its
//     own shape, in the room beside the list. Narrow: the list goes under the page.
//   - A number pointed at anywhere (a setting on the left) lights it on the page.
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
  window.HTMLElement.prototype.scrollIntoView = function () {};
  global.window = window; global.document = window.document; global.navigator = window.navigator;
  window.__css = css;
  const testBlock = `
    window.__testResults = [];
    const __check = (label, fn) => { try { fn(); window.__testResults.push({ label, ok: true }); } catch (e) { window.__testResults.push({ label, ok: false, err: e.message }); } };
    window.__run = (async () => {
      _autosaveToldUser = true; scheduleAutosave = () => {}; pushHistory = () => {};
      renderDeckPageCanvas = async () => null; _dsBrandFontsReady = async () => {};
      _wbRenderSample = async () => ({ canvas: null, marks: { spec: { x: 40, y: 100, w: 300, h: 40 }, art: { x: 400, y: 90, w: 480, h: 380 }, frame: { x: 40, y: 330, w: 120, h: 60 }, plan: { x: 40, y: 400, w: 90, h: 90 }, elev: { x: 140, y: 400, w: 120, h: 90 } } });
      dashProjectData = [];
      try { openDeckStudio('project'); } catch (e) {}
      const $ = (id) => document.getElementById(id);
      await _dsRenderCoverPreview();
      __check('EXACT ASK: the numbered list sits BESIDE the page, not a scroll below it', () => {
        const bench = $('wbBench'); if (!bench) throw new Error('no #wbBench');
        if ($('wbShapes').parentNode !== bench || $('wbStageArea').parentNode !== bench) throw new Error('the list and the page are not in one row');
        if (!$('wbStageArea').contains($('dsProjCoverPrev')) || !$('wbStageArea').contains($('wbTags'))) throw new Error('the page and its tags left the stage');
        if ($('wbShapes').querySelectorAll('.wb-shape').length !== $('wbTags').querySelectorAll('.wb-tag').length) throw new Error('list and tags differ');
      });
      __check('EXACT ASK: nothing stacked above the page: Style and How it connects are hidden views', () => {
        if (_wbView !== 'pages') throw new Error('opens on ' + _wbView);
        if (!$('wbStyle').hidden || !$('wbFlow').hidden) throw new Error('style or connections still showing above the page');
        const pages = $('dsProjPrevTabs').closest('.wb-view');
        if (!pages || pages.hidden) throw new Error('the pages view is hidden');
        const btns = Array.from($('wbViews').querySelectorAll('[data-wb-view]')).map(b => b.textContent).join('|');
        if (btns !== 'Pages|Style|How it connects') throw new Error('views: ' + btns);
      });
      __check('a view button shows that view alone, and Style draws its rows', () => {
        $('wbViews').querySelector('[data-wb-view="style"]').onclick();
        if ($('wbStyle').hidden || !$('wbFlow').hidden || !$('dsProjPrevTabs').closest('.wb-view').hidden) throw new Error('style view wrong');
        if ($('wbStyle').querySelectorAll('.wb-type-row').length !== 5) throw new Error('no type rows');
        if (!$('wbViews').querySelector('[data-wb-view="style"]').classList.contains('active')) throw new Error('button not lit');
        _wbSetView('flow');
        if ($('wbFlow').hidden || !$('wbStyle').hidden) throw new Error('flow view wrong');
        _wbSetView('pages');
        if (!$('wbFlow').hidden || $('dsProjPrevTabs').closest('.wb-view').hidden) throw new Error('back to pages failed');
      });
      const size = (el, w, h) => { Object.defineProperty(el, 'clientWidth', { configurable: true, get: () => w }); Object.defineProperty(el, 'clientHeight', { configurable: true, get: () => h }); };
      __check('_wbFit pins the bench to the visible height and fits the page at its own shape', () => {
        size($('dsTabProject'), 1800, 820); size($('dsProjRight'), 1190, 784);
        size($('wbStageArea'), 860, 600);
        _wbFit();
        if ($('dsProjRight').style.height !== '784px') throw new Error('bench height ' + $('dsProjRight').style.height);
        if ($('dsProjRight').style.position !== 'sticky') throw new Error('bench is not pinned');
        const st = $('wbStage');
        if (st.style.width !== '860px' || st.style.height !== Math.round(860 * 540 / 936) + 'px') throw new Error('width-bound: ' + st.style.width + ' x ' + st.style.height);
        size($('wbStageArea'), 860, 300);
        _wbFit();
        if (st.style.height !== '300px' && Math.abs(parseFloat(st.style.height) - 300) > 1) throw new Error('height-bound: ' + st.style.height);
        if (parseFloat(st.style.width) > 860) throw new Error('wider than its room');
        if ($('dsProjRight').classList.contains('wb-narrow')) throw new Error('wide bench marked narrow');
        size($('dsProjRight'), 600, 784); _wbFit();
        if (!$('dsProjRight').classList.contains('wb-narrow')) throw new Error('a narrow bench keeps the list beside the page');
      });
      __check('the CSS lays the page and the list side by side, and stacks them when narrow', () => {
        const c = window.__css;
        if (c.indexOf('.wb-bench { flex: 1 1 auto; min-height: 0; display: grid; grid-template-columns: minmax(0, 1fr) 300px;') < 0) throw new Error('no side-by-side grid');
        if (c.indexOf('.wb-col.wb-narrow .wb-bench { grid-template-columns: minmax(0, 1fr);') < 0) throw new Error('no narrow stack');
        if (c.indexOf('.wb-shapes { min-height: 0; overflow-y: auto;') < 0) throw new Error('the list does not scroll inside the bench');
      });
      __check('pointing at a number on a setting on the left lights it on the page', () => {
        const b = $('dsProjType').querySelector('.wb-num[data-wb-num="1"]'); if (!b) throw new Error('no badge 1');
        b.dispatchEvent(new window.MouseEvent('mouseenter'));
        const lit = Array.from($('wbTags').querySelectorAll('.wb-tag.lit')).map(t => t.textContent);
        b.dispatchEvent(new window.MouseEvent('mouseleave'));
        if (!lit.length || lit.some(n => n !== '1')) throw new Error('lit: ' + lit.join());
        if ($('wbTags').querySelectorAll('.wb-tag.lit').length) throw new Error('stayed lit');
      });
    })();
  `;
  const quiet = console.error, qw = console.warn; console.error = () => {}; console.warn = () => {};
  try { window.eval(src + '\n' + testBlock); await window.__run; await new Promise(r => setTimeout(r, 20)); } catch (e) { console.error = quiet; console.error('LOAD/RUN FAILED:', e.message); process.exit(1); }
  console.error = quiet; console.warn = qw;
  const all = window.__testResults || [];
  const bad = all.filter(r => !r.ok);
  all.forEach(r => console.log((r.ok ? 'OK:  ' : 'FAIL:') + ' ' + r.label + (r.ok ? '' : ' -> ' + r.err)));
  console.log('\n--- Summary ---');
  console.log(bad.length ? bad.length + ' FAILURES' : 'ALL PASSED (' + all.length + ')');
  process.exit(bad.length ? 1 : 0);
})();
