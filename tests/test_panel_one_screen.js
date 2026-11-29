// 21.06: THE SPEC PAGE PANEL ON ONE SCREEN. "I do not think we need the art spec in the right panel
// since it's labelled in the spec page. The breaker page options is not totally clear, maybe putting
// on/off pill switch like on the Show in elevations guides. Still having to scroll the right panel,
// I can see designers are going to miss stuff, needs to be simplified and more compact but still
// readable and understand what features do when you select them and if they effect things on the
// page. Revert to live preview, I'm not sure that button is doing anything on the spec page" (Jordan).
//   - Three captioned groups: ON THIS PAGE, PAGES, WHOLE DECK; nothing pinned; no piece card.
//   - The breaker is an on/off switch; its scope and options only while on.
//   - A control under ON THIS PAGE outlines its part of the page while pointed at (_dsSlotHiSet),
//     from the rects of the render that drew the picture on screen (page._rects).
//   - Revert to live preview is gone.
const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
(async () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  const htmlSrc = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const dom = new JSDOM(htmlSrc, { url: 'https://example.com/', pretendToBeVisual: true, runScripts: 'outside-only' });
  const { window } = dom;
  window.HTMLCanvasElement.prototype.getContext = () => null;
  window.fetch = () => Promise.reject(new Error('no network in test'));
  global.window = window; global.document = window.document; global.navigator = window.navigator;
  window.__src = src;
  const testBlock = `
    window.__testResults = [];
    const __check = (label, fn) => { try { fn(); window.__testResults.push({ label, ok: true }); } catch (e) { window.__testResults.push({ label, ok: false, err: e.message }); } };
    window.__run = (async () => {
      _autosaveToldUser = true; scheduleAutosave = () => {}; pushHistory = () => {};
      _dsRenderCenter = () => {}; _dsRenderRail = () => {}; _dsPriorityRerender = () => {}; _dsQueuePreview = () => {};
      const $ = (id) => document.getElementById(id);
      dashProjectData = [Object.assign(_cloneData(dashDefaultData), { id: 'ART.1', extW: 24, extH: 24, location: 'LOBBY' }),
                         Object.assign(_cloneData(dashDefaultData), { id: 'ART.2', extW: 18, extH: 12, location: 'BAR' })];
      elevations = [];
      editorialContent.specTemplate = 'frameSpecDetail'; editorialContent.elevBreakers = false; delete editorialContent.unitBreakers;
      const panel = () => {
        _dsPages = _deckPageList(); _dsIndex = _dsPages.findIndex(d => d.kind === 'spec' && d.title === 'ART.1');
        _dsToolsActiveTab = 'page';
        _dsBuilt[_deckPageKey(_dsPages[_dsIndex])] = 'data:image/jpeg;base64,AAAA';
        _dsRenderTools();
        return $('dsToolsPageBody');
      };
      const t = panel();
      __check('EXACT ASK: three groups that say what they reach, in order: On this page, Pages, Whole deck', () => {
        const hs = Array.from(t.querySelectorAll('.ds-pgroup > .ds-pgroup-h')).map(h => h.firstChild.textContent);
        if (hs.join('|') !== 'On this page|Pages|Whole deck') throw new Error('groups: ' + hs.join('|'));
        const g = t.querySelectorAll('.ds-pgroup');
        if (!g[0].querySelector('[data-slot]') || !g[0].querySelector('[data-piece-text]')) throw new Error('ticks or text boxes not under On this page');
        if (!g[1].querySelector('#dsUnitBreaker')) throw new Error('breaker not under Pages');
        if (!g[2].querySelector('.ds-deck-mode-line') || !g[2].querySelector('#dsUnitsLine')) throw new Error('deck layout or units not under Whole deck');
        if (t.querySelector('.ds-tools-sticky')) throw new Error('a pinned block is still eating the panel');
      });
      __check('EXACT ASK: no piece card in the deck panel; Edit in Items on the code line instead', () => {
        if (t.querySelector('.piece-insp')) throw new Error('the piece card is back');
        const lk = t.querySelector('.ds-edit-items');
        if (!lk || lk.textContent !== 'Edit ART.1 in Items') throw new Error('no Edit in Items link');
      });
      __check('EXACT ASK: Revert to live preview is gone, even on a page with a built picture', () => {
        if (t.textContent.indexOf('Revert to live preview') >= 0) throw new Error('still offered');
      });
      __check('EXACT ASK: the breaker is an on/off switch; off shows nothing else', () => {
        const sw = $('dsUnitBreaker');
        if (!sw.classList.contains('lg-switch') || sw.getAttribute('aria-checked') !== 'false') throw new Error('not an off switch');
        if ($('dsUnitBreakerScope') || $('dsBreakerNoPlan')) throw new Error('options shown while off');
        if (t.textContent.indexOf('This piece: ') >= 0) throw new Error('a one-piece page repeats the code the heading names');
      });
      __check('turning it on adds this piece\\'s breaker, then offers This piece only / Every set and the options', () => {
        _dsSelectUnit = () => {}; _dsRefresh = () => {};
        $('dsUnitBreaker').onclick({ preventDefault() {} });
        if (!_specUnitBreakerOn('ART.1', _elevBreakers()) || _elevBreakers()) throw new Error('on should mean this piece, not the deck');
        const t2 = panel();
        const sw = $('dsUnitBreaker');
        if (sw.getAttribute('aria-checked') !== 'true') throw new Error('switch not on');
        const segs = Array.from(t2.querySelectorAll('#dsUnitBreakerScope button')).map(b => b.textContent).join('|');
        if (segs !== 'This piece only|Every set') throw new Error('scope: ' + segs);
        if (!$('dsBreakerNoPlan') || $('dsBreakerNoPlan').disabled) throw new Error('options missing or greyed while on');
        sw.onclick({ preventDefault() {} });
        if (_specUnitBreakerOn('ART.1', _elevBreakers())) throw new Error('switching off left the breaker');
        panel();
      });
      __check('EXACT ASK: each page part control knows which part of the page it changes', () => {
        const hi = (k) => t.ownerDocument.querySelector('#dsToolsPageBody [data-slot="' + k + '"]').closest('[data-slot-hi]').getAttribute('data-slot-hi');
        const tt = panel();
        if (hi('frame') !== 'frame' || hi('profile') !== 'frame' || hi('plan') !== 'plan' || hi('elevation') !== 'elev') throw new Error('tick mapping wrong');
        if (!tt.querySelector('.ds-fit-row[data-slot-hi="elev"]')) throw new Error('Long wall drawing does not point at the elevation');
        if (!tt.querySelector('#dsUnitsLine').closest('[data-slot-hi="spec"]')) throw new Error('Units does not point at the spec lines');
      });
      __check('EXACT ASK: pointing at one outlines that part, from the picture on screen\\'s own rects', () => {
        const c = $('dsCenter'); c.innerHTML = '';
        const page = document.createElement('div'); page.setAttribute('data-ds-key', 'spec:ART.1'); c.appendChild(page);
        _specSlotRects['spec:ART.1'] = [{ k: 'elev', x: 700, y: 400, w: 100, h: 50 }];          // a stray render's layout
        page._rects = { plan: [], art: [], slot: [{ k: 'elev', x: 106, y: 398, w: 150, h: 79 }] };   // the picture's own
        _dsSlotHiNow = null;
        const row = $('dsToolsPageBody').querySelector('[data-slot="elevation"]');
        row.dispatchEvent(new window.MouseEvent('mouseover', { bubbles: true }));
        const o = page.querySelector('.ds-slot-hi');
        if (!o) throw new Error('nothing outlined');
        if (o.style.left !== (106 / 936 * 100) + '%' || o.style.width !== (150 / 936 * 100) + '%') throw new Error('outlined the stray layout: ' + o.style.cssText);
        if (o.textContent !== 'Elevation') throw new Error('tag: ' + o.textContent);
        document.body.dispatchEvent(new window.MouseEvent('mouseover', { bubbles: true }));
        if (page.querySelector('.ds-slot-hi')) throw new Error('outline stayed after the pointer left');
      });
      __check('every spec render hands its rects over with its picture, and the centre keeps them', () => {
        const S = window.__src;
        const a = S.indexOf('async function renderSpecPageCanvas');
        const body = S.slice(a, S.indexOf('function _previewQuality', a));
        if (body.indexOf('_cv._rects = { plan: rec._planRects || [], art: rec._artRects || [], slot: rec._slotRects || [] }') < 0) throw new Error('the picture does not carry its rects');
        if (S.indexOf('page._rects = _dsBuiltRects[_pk] || null;') < 0 || S.indexOf('page._rects = cv2._rects || null;') < 0) throw new Error('the centre page does not take its picture\\'s rects');
        if (S.split('_dsPageRects(page, desc, ').length - 1 < 3) throw new Error('backlinks, hover buttons and the drop target do not all read the page\\'s own rects');
      });
      __check('a reserved box records its part too, so an unbuilt plan or wall still outlines', () => {
        const doc = {}; _specPlanRectsBegin(doc, 'spec:BOX');
        const stub = { setLineDashPattern() {}, setFillColor() {}, rect() {}, setDrawColor() {}, setLineWidth() {} };
        Object.assign(doc, stub);
        _specSwatchBox(doc, 10, 20, 30, 40, 'Floorplan', null);
        if (!doc._slotRects.length || doc._slotRects[0].k !== 'plan') throw new Error(JSON.stringify(doc._slotRects));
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
