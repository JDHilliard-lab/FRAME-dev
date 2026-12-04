// 21.37: "can we make sure all around, anything that gets edited updates everyone ... including
// changing the elevation layouts and it updates in the elevation breaker pages too. Do we need to
// always hit the update eye icon refresh button" (Jordan). A built spec / breaker page sat yellow
// after any edit until the eye was clicked, and a breaker's rail thumbnail was keyed on the page and
// its pieces but not on its wall, so moving frames on the wall kept the old thumbnail.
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
    window.__done = (async () => {
      _autosaveToldUser = true; scheduleAutosave = () => {};
      const W = (ms) => new Promise(r => setTimeout(r, ms));
      elevations = [
        { id: 'w1', name: 'LOBBY', wallW: 144, wallH: 108, frames: [{ id: 'ART.1A', letter: 'A', x: 40, y: 40, w: 20, h: 26, active: true, dimTo: [] }] },
        { id: 'w2', name: 'HALL', wallW: 144, wallH: 108, frames: [{ id: 'ART.2A', letter: 'A', x: 40, y: 40, w: 20, h: 26, active: true, dimTo: [] }] },
      ];
      dashProjectData.length = 0;
      dashProjectData.push(Object.assign(_cloneData(dashDefaultData), { id: 'ART.1A' }), Object.assign(_cloneData(dashDefaultData), { id: 'ART.2A' }));
      let open = true; _dsIsOpen = () => open;
      let q = 0, auto = 0;
      const realQ = _dsQueuePreview, realA = _dsScheduleAutoBuild;
      _dsQueuePreview = () => { q++; }; _dsScheduleAutoBuild = () => { auto++; };

      await W(10); q = 0; auto = 0;   // boot's own history entry settles first
      pushHistory(); await W(10);
      __check('EXACT ASK: an edit with the deck on screen rebuilds the page and the rail by itself', () => {
        if (q < 1) throw new Error('page build not queued');
        if (auto < 1) throw new Error('rail rebuild not scheduled');
      });
      open = false; q = 0; auto = 0;
      pushHistory(); await W(10);
      __check('with the deck closed an edit builds nothing (it builds when it opens)', () => {
        if (q || auto) throw new Error('built while closed: ' + q + '/' + auto);
      });

      // A built page that an edit made stale rebuilds itself when shown, once per edit.
      open = true; q = 0;
      const desc = { kind: 'spec', _install: true, _groupKey: 'ART.1', _ovKey: 'elevgrp:ART.1', title: 'ART.1A', _elevIdx: 0, row: dashProjectData[0] };
      _dsPages = [desc]; _dsIndex = 0;
      const key = _deckPageKey(desc);
      _dsBuilt[key] = 'data:image/png;base64,AAAA'; _dsBuiltGen[key] = _dsEditGen - 1;
      _dsPreviewTimer = null; _dsPreviewQueued = false;
      _dsRenderCenter(); _dsRenderCenter();
      __check('EXACT BUG: a stale built page rebuilds itself instead of waiting for the eye button', () => {
        if (q !== 1) throw new Error('queued ' + q + ' times (want exactly 1)');
      });
      _dsBuiltGen[key] = _dsEditGen; q = 0;
      _dsRenderCenter();
      __check('an up-to-date page does not rebuild', () => { if (q) throw new Error('rebuilt a fresh page'); });

      // The rail thumbnail follows its wall, and only its wall.
      const breaker2 = { kind: 'spec', _install: true, _groupKey: 'ART.2', _ovKey: 'elevgrp:ART.2', title: 'ART.2A', _elevIdx: 1, row: dashProjectData[1] };
      const k1 = _dsThumbCacheKey(desc), k2 = _dsThumbCacheKey(breaker2);
      elevations[0].frames[0].x += 18; open = false; pushHistory();
      __check('EXACT BUG: moving a frame on the wall changes its breaker\\'s thumbnail key', () => {
        if (_dsThumbCacheKey(desc) === k1) throw new Error('breaker thumbnail key did not change');
      });
      __check('...and leaves another wall\\'s breaker alone', () => {
        if (_dsThumbCacheKey(breaker2) !== k2) throw new Error('an unrelated breaker went stale');
      });
      _dsQueuePreview = realQ; _dsScheduleAutoBuild = realA;
    })();
  `;
  const quietErr = console.error; console.error = () => {};
  try { window.eval(src + '\n' + testBlock); await window.__done; } catch (e) { console.error = quietErr; console.error('LOAD FAILED:', e.message); process.exit(1); }
  console.error = quietErr;
  let fail = 0; const all = window.__r || [];
  all.forEach(r => { if (r.ok) console.log('OK:   ' + r.label); else { fail++; console.log('FAIL: ' + r.label + ' -> ' + r.err); } });
  console.log('\n--- Summary ---');
  console.log(fail ? fail + ' FAILURES' : 'ALL PASSED (' + all.length + ')');
  process.exit(fail || !all.length ? 1 : 0);
})();
