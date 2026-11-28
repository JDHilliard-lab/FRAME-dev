// 21.03: THE WORKBENCH SAMPLE PROJECT. "I think it should look more finished, for the workbench
// use real frames and a fake plan view, just so it is super clear what goes where, and maybe it
// can explain how everything connects, plan pins control the spec on the plan per item or
// placement, maybe make the frame page have it filled even if I'm not using those frames in the
// specific project, maybe have it auto change the columns so designers know they can do that.
// Right now it looks too blocky, not totally clear how it translates to the real thing" (Jordan).
//   - Every tab draws ONE sample: the salon ART.001 A-E in real library mouldings with painted
//     art, on a drawn plan with pins and wall lines. Nothing reads or writes the project.
//   - Spec / group pages go through the real drawers in sample mode (ctx.sample): the real wall
//     thumbnail, plan crop and moulding photos instead of the cards' grey boxes.
//   - EXACT BUG found on the way: the per-piece sample (like the template cards) carried
//     `_manual`, which sends every page to the SET drawer, so "Spec page" never showed the
//     per-piece layout. The sample pins its layout with `_tplFixed` instead.
//   - The frames tab steps its columns 1 to 4 (preview only: the deck's setting is never written).
//   - How the pages connect: Items, Walls, Floorplan pins, and what each feeds.
const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
(async () => {
  const root = path.join(__dirname, '..');
  const src = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  const htmlSrc = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'library-manifest.json'), 'utf8'));
  const dom = new JSDOM(htmlSrc, { url: 'https://example.com/', pretendToBeVisual: true, runScripts: 'outside-only' });
  const { window } = dom;
  window.HTMLCanvasElement.prototype.getContext = () => null;
  window.fetch = () => Promise.reject(new Error('no network in test'));
  window.HTMLElement.prototype.scrollIntoView = function () {};
  global.window = window; global.document = window.document; global.navigator = window.navigator;
  window.__exists = (p) => fs.existsSync(path.join(root, p));
  window.__manifest = manifest;
  window.__src = src;
  const testBlock = `
    window.__testResults = [];
    const __check = async (label, fn) => { try { await fn(); window.__testResults.push({ label, ok: true }); } catch (e) { window.__testResults.push({ label, ok: false, err: e.message }); } };
    window.__run = (async () => {
      _autosaveToldUser = true; scheduleAutosave = () => {}; pushHistory = () => {};
      _dsBrandFontsReady = async () => {};
      const $ = (id) => document.getElementById(id);
      // A doc that VALIDATES: every number it is handed must be finite, and it keeps the words.
      const vdoc = () => {
        const bad = [], words = [];
        const internal = { pageSize: { getWidth: () => 936, getHeight: () => 540 }, getFontSize: () => 10 };
        const p = new Proxy({}, { get: (t, k) => {
          if (k === 'internal') return internal;
          if (k === '__bad') return bad;
          if (k === '__words') return words;
          if (k === 'getTextWidth') return (s) => String(s).length * 4;
          if (k === 'splitTextToSize') return (s) => [String(s)];
          if (k === 'getFontSize') return () => 10;
          if (k === 'getFontList') return () => ({});
          if (k === 'getLineHeightFactor') return () => 1.15;
          if (k === 'then') return undefined;
          return (...a) => {
            a.forEach(v => { if (typeof v === 'number' && !isFinite(v)) bad.push(String(k)); });
            if (k === 'text') words.push(Array.isArray(a[0]) ? a[0].join(' ') : String(a[0]));
            return p;
          };
        } });
        return p;
      };
      const snap = () => JSON.stringify({ d: dashProjectData, e: elevations, f: floorplanLevels, fr: (editorialContent.frameRec || {}).cols, cats: editorialContent.artCategories });

      await __check('EXACT ASK: real frames: every sample moulding is a real library entry, swatch, corner and profile on disk', () => {
        if (WB_SAMPLE_FRAMES.length < 6) throw new Error(WB_SAMPLE_FRAMES.length + ' frames: the frames page needs enough to fill columns');
        WB_SAMPLE_FRAMES.forEach(fr => {
          const m = window.__manifest.find(x => x.code === fr.code);
          if (!m) throw new Error(fr.code + ' is not in the library');
          if (Math.abs(m.width - fr.fW) > 1e-6 || Math.abs(m.depth - fr.fHeight) > 1e-6 || Math.abs(m.rabbet - fr.rabbetDepth) > 1e-6) throw new Error(fr.code + ' sizes disagree with the library');
          ['swatch', 'corner', 'profile'].forEach(w => { const p = _wbFramePath(fr, w); if (!window.__exists(p)) throw new Error(fr.code + ' ' + w + ' missing: ' + p); });
        });
      });

      await __check('the sample pieces wear those mouldings and carry an image code each', () => {
        SPEC_TPL_DEMO_SALON.forEach((s, i) => {
          const r = _wbSampleRow(i);
          const fr = WB_SAMPLE_FRAMES[s.frame || 0];
          if (r.fType !== 'image' || r.swatchDataUrl !== _wbFramePath(fr)) throw new Error(r.id + ' is not in its library moulding');
          if (r.fCode !== fr.code) throw new Error(r.id + ' frame code ' + r.fCode);
          if (!r.imageCode || r.imageCode === 'IMAGE_CODE') throw new Error(r.id + ' has a placeholder image code');
        });
        if (window.__src.indexOf('r.artworkUrl = _wbArtUrl(i);') < 0) throw new Error('the pieces are not painted');
      });

      await __check('EXACT BUG: the per-piece sample draws the PER-PIECE page, not a set of one', async () => {
        const d = _wbSampleDesc('frameSpecDetail');
        if (d._manual) throw new Error('_manual sends the page to the set drawer');
        if (_deckSpecTpl(d) !== 'frameSpecDetail') throw new Error('layout resolved to ' + _deckSpecTpl(d));
        const p0 = _drawSpecPageTemplate, s0 = _drawSpecSetPage;
        let went = '', ctxSeen = null;
        _drawSpecPageTemplate = async (doc, l, pn, m, r, tpl, ctx) => { went = 'piece:' + tpl; ctxSeen = ctx; };
        _drawSpecSetPage = async () => { went = 'set'; };
        const S = { wall: _wbSampleWall(), marks: {} };
        await _drawDeckSpecPage(vdoc(), d, { PW: 936, PH: 540, M: 40, swatch: true, sample: S });
        const g = _wbSampleDesc(_groupTplKey());
        let went2 = '';
        _drawSpecSetPage = async (doc, l, pn, m, unit, tpl, ctx) => { went2 = 'set:' + (ctx.sample === S); };
        await _drawDeckSpecPage(vdoc(), g, { PW: 936, PH: 540, M: 40, swatch: true, sample: S });
        _drawSpecPageTemplate = p0; _drawSpecSetPage = s0;
        if (went !== 'piece:frameSpecDetail') throw new Error('per-piece sample went to ' + went);
        if (!ctxSeen || ctxSeen.sample !== S || !ctxSeen.swatch) throw new Error('the sample did not ride on ctx');
        if (went2 !== 'set:true') throw new Error('group sample went to ' + went2);
      });

      await __check('sample mode swaps the grey boxes for the real wall, plan crop and moulding photos', () => {
        const S = window.__src;
        ["elev = SAMPLE ? SAMPLE.wall :", "const pc = SAMPLE ? SAMPLE.planCrop :", "const imgs = SAMPLE ? await SAMPLE.frameImgs(r) :",
         "if (tpl.elevation && SWATCH && !SAMPLE)", "if (tpl.plan && SWATCH && !SAMPLE)", "if (SAMPLE) groupElev = SAMPLE.wall;",
         "_sharedFrames = await SAMPLE.strip(members)", "swatch: SWATCH && !SAMPLE,", "wireframe: (SWATCH && !SAMPLE) || _isWireframe()"].forEach(k => {
          if (S.indexOf(k) < 0) throw new Error('missing: ' + k);
        });
        // A real page never has a sample: only a swatch (card) descriptor can carry one.
        if (S.indexOf('sample: (desc._tplSwatch && desc._wbSample) || null') < 0) throw new Error('a real page could pick up a sample');
      });

      await __check('EXACT ASK: a plan view: pins, one per placement, numbered in code order, each on a wall', () => {
        const en = _wbPlanEntries();
        if (en.length < 5) throw new Error(en.length + ' pins');
        const set = en.filter(e => e.code === SPEC_TPL_DEMO_GROUP_ID);
        if (set.length !== 1) throw new Error('ART.001 has ' + set.length + ' pins: a set shares ONE');
        if ((set[0].letters || []).join('') !== 'ABCDE') throw new Error('the set pin does not list its pieces: ' + set[0].letters);
        en.forEach((e, i) => {
          if (e.num !== String(i + 1).padStart(2, '0')) throw new Error(e.code + ' is pin ' + e.num);
          if (!(e.planX >= 0 && e.planX <= 1 && e.planY >= 0 && e.planY <= 1)) throw new Error(e.code + ' pin off the plan');
          const w = e.wallLine; if (!w || [w.x1, w.y1, w.x2, w.y2].some(v => !(v >= 0 && v <= 1))) throw new Error(e.code + ' has no wall line on the plan');
        });
        const keys = _artCats().map(c => c.key);
        if (en.some(e => keys.indexOf(e.category) < 0)) throw new Error('a pin uses a category the project does not have');
      });

      await __check('the sample never touches the project, whatever is drawn or stepped', async () => {
        const before = snap();
        _wbSampleWall(); _wbSampleDesc(_perPieceTplKey()); _wbSampleDesc(_groupTplKey()); _wbPlanEntries(); _dsPreviewSections();
        const S = await _wbSampleCtx();
        await _wbDrawWallPage(vdoc(), 'breaker', { PW: 936, PH: 540 }, S);
        await _wbDrawWallPage(vdoc(), 'install', { PW: 936, PH: 540 }, S);
        if (snap() !== before) throw new Error('project data changed');
      });

      await __check('the breaker and install pages compose with finite numbers and say what a page says', async () => {
        const S = await _wbSampleCtx();
        const b = vdoc(); await _wbDrawWallPage(b, 'breaker', { PW: 936, PH: 540 }, S);
        const i = vdoc(); await _wbDrawWallPage(i, 'install', { PW: 936, PH: 540 }, S);
        [b, i].forEach((d, n) => {
          if (d.__bad.length) throw new Error((n ? 'install' : 'breaker') + ' got a non-finite number in ' + d.__bad.join());
          const w = d.__words.join('|');
          ['ELEVATION DETAIL', 'INSTALLATION NOTE', 'ART.001-A', 'ART.001-E'].forEach(k => { if (w.indexOf(k) < 0) throw new Error((n ? 'install' : 'breaker') + ' never prints ' + k); });
        });
        if (i.__words.join('|').indexOf('PIECES') < 0) throw new Error('the install page has no piece list');
        if (!S.marks.legend || !S.marks.notes) throw new Error('the tags have nothing to sit on: ' + Object.keys(S.marks));
      });

      await __check('EXACT ASK: the frames tab steps its columns 1 to 4 and never writes the deck setting', () => {
        _frameRecCfg().cols = 2;
        const holder = $('dsProjCoverPrev') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'dsProjCoverPrev' }));
        Object.defineProperty(holder, 'offsetParent', { configurable: true, get: () => document.body });
        const r0 = _dsRenderCoverPreview; let renders = 0;
        _dsRenderCoverPreview = () => { renders++; };
        _dsPreviewTab = 'frameRec'; _wbFrameCols = 1;
        const seen = [];
        for (let k = 0; k < 4; k++) { _wbColsTick(); seen.push(_wbFrameCols); }
        _dsPreviewTab = 'spec'; _wbColsTick();
        _dsRenderCoverPreview = r0;
        if (seen.join() !== '2,3,4,1') throw new Error('stepped ' + seen.join());
        if (renders !== 4) throw new Error(renders + ' renders');
        if (_wbFrameCols !== 0 || _wbColsTimer) throw new Error('leaving the tab did not stop it');
        if (_frameRecCfg().cols !== 2) throw new Error('the deck setting was written: ' + _frameRecCfg().cols);
        if (window.__src.indexOf('(pageArg && !Array.isArray(pageArg) && pageArg.cfg) || _frameRecCfg()') < 0) throw new Error('the frames page cannot take a layout of its own');
      });

      await __check('EXACT ASK: the frames page is filled from the library even with no frames in the project', async () => {
        dashProjectData = [];
        const f = await _wbFrameEntries();
        if (f.length !== WB_SAMPLE_FRAMES.length) throw new Error(f.length + ' frames');
        if (f.some(x => !x.code || !x.sizeText || !x.vendor || !(x.count > 0))) throw new Error('a card is missing its words');
        const pages = _frameRecPlanPages(f, Object.assign({}, _frameRecCfg(), { cols: 2 }));
        if (!pages[0].frames.length) throw new Error('no cards on the page');
      });

      await __check('EXACT ASK: how the pages connect: Items, Walls and Floorplan pins, and what each feeds', () => {
        try { openDeckStudio('project'); } catch (e) {}
        const fl = $('wbFlow'); if (!fl) throw new Error('no connections section');
        const src = Array.from(fl.querySelectorAll('[data-wb-src]'));
        if (src.map(b => b.getAttribute('data-wb-src')).join() !== '9,7,8') throw new Error('sources ' + src.map(b => b.getAttribute('data-wb-src')));
        const pins = src[2].textContent;
        if (pins.indexOf('One pin per placement') < 0 || pins.indexOf('Floorplan thumbnail') < 0) throw new Error('pins line: ' + pins);
        // Pointing at a source lights its numbers on the page.
        const sec = _dsPreviewSections().find(s => s.key === 'spec');
        _wbTagsInto(sec, { spec: { x: 40, y: 100, w: 300, h: 40 }, art: { x: 400, y: 90, w: 480, h: 380 }, frame: { x: 40, y: 330, w: 120, h: 60 }, plan: { x: 40, y: 400, w: 90, h: 90 }, elev: { x: 140, y: 400, w: 120, h: 90 } });
        src[2].onmouseenter();
        const lit = Array.from(document.querySelectorAll('#wbTags .wb-tag.lit')).map(t => t.textContent);
        src[2].onmouseleave();
        if (lit.join() !== '8') throw new Error('lit: ' + lit.join());
      });

      await __check('a tag sits on the part the drawing reported, and a part the layout lacks loses its tag AND its line', () => {
        const p = _wbTagPos({ at: 'plan', dx: 6, dy: 6 }, { plan: { x: 100, y: 200, w: 50, h: 50 } });
        if (Math.abs(p.x - 106 / 936) > 1e-9 || Math.abs(p.y - 206 / 540) > 1e-9) throw new Error(JSON.stringify(p));
        const q = _wbTagPos({ at: 'spec', fx: 1, dx: 20 }, { spec: { x: 40, y: 100, w: 300, h: 40 } });
        if (Math.abs(q.x - 360 / 936) > 1e-9) throw new Error('fx: ' + JSON.stringify(q));
        const sec = _dsPreviewSections().find(s => s.key === 'spec');
        _wbTagsInto(sec, { spec: { x: 40, y: 100, w: 300, h: 40 } });
        const tags = Array.from(document.querySelectorAll('#wbTags .wb-tag')).map(t => t.textContent);
        if (tags.indexOf('8') >= 0 || tags.indexOf('7') >= 0) throw new Error('a tag for a part not drawn: ' + tags.join());
        if (document.querySelectorAll('#wbShapes .wb-shape').length !== tags.length) throw new Error('list and tags differ');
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
