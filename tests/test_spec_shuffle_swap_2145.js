// 21.45: "how can I let people know they can do that, and can I do all the frame shuffle and image
// swaps on the spec pages?" (Jordan).
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const path = require('path');
(async () => {
  const root = path.join(__dirname, '..');
  const src = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  const htmlSrc = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const dom = new JSDOM(htmlSrc, { url: 'https://example.com/', pretendToBeVisual: true, runScripts: 'outside-only', virtualConsole: new VirtualConsole() });
  const { window } = dom;
  window.HTMLCanvasElement.prototype.getContext = () => null;
  window.fetch = () => Promise.reject(new Error('no network in test'));
  global.window = window; global.document = window.document; global.navigator = window.navigator;
  window.__src = src;
  const testBlock = `
    window.__testResults = [];
    const __check = async (label, fn) => { try { await fn(); window.__testResults.push({ label, ok: true }); } catch (e) { window.__testResults.push({ label, ok: false, err: e.message }); } };
    _autosaveToldUser = true; scheduleAutosave = () => {};
    let pushes = 0; pushHistory = () => { pushes++; };
    let toasts = []; _toast = (t, b) => { toasts.push(t + ': ' + b); };
    let deckRebuilds = 0; _dsAfterFrameApply = () => { deckRebuilds++; };
    const row = (id, extra) => Object.assign(_cloneData(dashDefaultData), { id, extW: 36, extH: 36, product: 'Framed Art', artworkUrl: '', artworkFile: '', imageCode: '' }, extra || {});
    const byId = (id) => dashProjectData.find(r => r.id === id);
    const P = (base, w, h) => ({ file: { name: base + '.jpg', size: 1, lastModified: 1 }, name: base + '.jpg', base, w, h, ratio: w / h });
    _ffDecode = (e) => Promise.resolve({ u: 'data:image/jpeg;base64,' + e.base, n: e.base, w: e.w, h: e.h, file: e.file });
    const seed = () => {
      dashProjectData = [row('L1.ART.S10-01A', { artworkUrl: 'data:a', artworkFile: 'placed-a', imageCode: 'placed-a' }), row('L1.ART.S10-01B', { artworkUrl: 'data:b', artworkFile: 'placed-b', imageCode: 'placed-b' }), row('EGD.1', { product: 'Wallcovering (EGD)' })];
      elevations = [{ id: 'w1', name: 'LOBBY', wallW: 118, wallH: 115, personPos: { x: -60 }, frames: [{ id: 'L1.ART.S10-01A', letter: 'A', x: 10, y: 30, w: 36, h: 36, active: true, dimTo: [] }, { id: 'L1.ART.S10-01B', letter: 'B', x: 60, y: 30, w: 36, h: 36, active: true, dimTo: [] }] }];
      dashProjectData.forEach((r, i) => pushUpdatesToElevations(i));
      currentElevIndex = 0; elevFrames = elevations[0].frames; elevPersonPos = elevations[0].personPos;
      pushes = 0; toasts = []; deckRebuilds = 0;
      _ffPool = [P('sq1', 900, 900), P('sq2', 1000, 1000), P('sq3', 950, 950), P('sq4', 800, 800)];
    };
    const desc = () => ({ kind: 'spec', title: 'L1.ART.S10-01', row: byId('L1.ART.S10-01A'), members: [byId('L1.ART.S10-01A'), byId('L1.ART.S10-01B')] });
    const mkPage = () => {
      const page = document.createElement('div'); document.body.appendChild(page);
      page._rects = { art: [{ id: 'L1.ART.S10-01A', x: 500, y: 170, w: 300, h: 300 }, { id: 'L1.ART.S10-01B', x: 930, y: 170, w: 300, h: 300 }] };
      _dsArtHotspots(page, desc());
      // jsdom has no layout: give each hover layer a box where the page drew it
      page.querySelectorAll(':scope > .ds-art-hot').forEach(h => { const L = h.getAttribute('data-art-id').endsWith('A') ? 0 : 400;
        h.getBoundingClientRect = () => ({ left: L, right: L + 300, top: 0, bottom: 300, width: 300, height: 300 }); });
      return page;
    };

    // the app's own first history snapshot lands on DOMContentLoaded: let it, before counting
    await new Promise(r => setTimeout(r, 50));
    await __check('EXACT ASK: a spec page picture has a Shuffle button, and it rolls that piece only', async () => {
      seed(); const page = mkPage();
      const b = page.querySelector('.ds-art-hot[data-art-id="L1.ART.S10-01A"] [data-art-act="shuffle"]');
      if (!b || b.textContent !== 'Shuffle') throw new Error('no Shuffle on the picture');
      b.click(); await new Promise(r => setTimeout(r, 20));
      if (!/^sq/.test(byId('L1.ART.S10-01A').artworkFile)) throw new Error('A not rolled: ' + byId('L1.ART.S10-01A').artworkFile);
      if (byId('L1.ART.S10-01B').artworkFile !== 'placed-b') throw new Error('B rolled too');
      if (pushes !== 1 || deckRebuilds !== 1) throw new Error(pushes + ' history steps, ' + deckRebuilds + ' page rebuilds');
      page.remove();
    });
    await __check('Shuffle pictures on this page rolls every picture on it, placed ones too, never the wallcovering', async () => {
      seed();
      await _ffShuffle(['L1.ART.S10-01A', 'L1.ART.S10-01B', 'EGD.1']);
      if (!/^sq/.test(byId('L1.ART.S10-01A').artworkFile) || !/^sq/.test(byId('L1.ART.S10-01B').artworkFile)) throw new Error('not both rolled');
      if (byId('L1.ART.S10-01A').artworkFile === byId('L1.ART.S10-01B').artworkFile) throw new Error('same picture twice');
      if (byId('EGD.1').artworkUrl) throw new Error('wallcovering got a picture');
      if (elevFrames[0].artworkUrl !== byId('L1.ART.S10-01A').artworkUrl) throw new Error('the wall did not follow');
      const S = window.__src, i = S.indexOf('function _dsRenderTools() {');
      const body = S.slice(i, S.indexOf('// WHERE THIS PAGE SITS', i));
      if (body.indexOf("'dsFfShuffle'") < 0 || body.indexOf('Shuffle pictures on this page') < 0) throw new Error('the page panel has no Shuffle pictures on this page');
    });
    await __check('EXACT ASK: Option-drag one picture onto another on a spec page swaps them', () => {
      seed(); const page = mkPage();
      const ev = (t, x, opts) => new window.MouseEvent(t, Object.assign({ clientX: x, clientY: 150, bubbles: true, cancelable: true, button: 0 }, opts || {}));
      page.dispatchEvent(ev('mousedown', 100, { altKey: true }));
      window.dispatchEvent(ev('mousemove', 300));
      if (!document.getElementById('elevPicGhost')) throw new Error('no picture follows the pointer');
      window.dispatchEvent(ev('mousemove', 500));
      if (!page.querySelector('.ds-art-hot.swap-target[data-art-id="L1.ART.S10-01B"]')) throw new Error('target not lit');
      window.dispatchEvent(ev('mouseup', 500));
      if (document.getElementById('elevPicGhost')) throw new Error('ghost left on screen');
      if (byId('L1.ART.S10-01A').artworkFile !== 'placed-b' || byId('L1.ART.S10-01B').artworkFile !== 'placed-a') throw new Error('not swapped');
      if (pushes !== 1 || deckRebuilds !== 1) throw new Error(pushes + ' history, ' + deckRebuilds + ' rebuilds');
      // without Option nothing happens (close-up drags and notes keep the page)
      seed(); const p2 = mkPage();
      p2.dispatchEvent(ev('mousedown', 100)); window.dispatchEvent(ev('mousemove', 500)); window.dispatchEvent(ev('mouseup', 500));
      if (byId('L1.ART.S10-01A').artworkFile !== 'placed-a' || pushes) throw new Error('a plain drag swapped');
      page.remove(); p2.remove();
    });
    await __check('Option-drag works from the picture\\'s own hover buttons (they cover a small picture), and an Option-click that does not move still clicks', async () => {
      seed(); const page = mkPage();
      const btn = page.querySelector('.ds-art-hot[data-art-id="L1.ART.S10-01A"] [data-art-act="shuffle"]');
      const ev = (t, x, opts) => new window.MouseEvent(t, Object.assign({ clientX: x, clientY: 150, bubbles: true, cancelable: true, button: 0 }, opts || {}));
      btn.dispatchEvent(ev('mousedown', 100, { altKey: true }));
      window.dispatchEvent(ev('mousemove', 300)); window.dispatchEvent(ev('mousemove', 500)); window.dispatchEvent(ev('mouseup', 500));
      if (byId('L1.ART.S10-01A').artworkFile !== 'placed-b') throw new Error('a drag from the hover button did not swap');
      await new Promise(r => setTimeout(r, 10));   // a person cannot click in the same tick as letting go
      seed(); const p2 = mkPage(); let clicked = 0;
      const b2 = p2.querySelector('.ds-art-hot[data-art-id="L1.ART.S10-01A"] [data-art-act="frame"]');
      b2.onclick = () => { clicked++; };
      b2.dispatchEvent(ev('mousedown', 100, { altKey: true })); window.dispatchEvent(ev('mouseup', 100)); b2.click();
      if (clicked !== 1 || byId('L1.ART.S10-01A').artworkFile !== 'placed-a') throw new Error('an Option-click on a button: clicked ' + clicked);
      page.remove(); p2.remove();
    });
    await __check('EXACT ASK (letting people know): the wall readout says Option-drag swaps, and the first shuffle shows a one-time tip', async () => {
      seed(); elevFrames[0].selected = true; _elevReadoutSync();
      const t = document.getElementById('elevReadout').textContent;
      if (t.indexOf('Option-drag') < 0) throw new Error('readout: ' + t);
      elevFrames[0].selected = false;
      localStorage.removeItem('frame-ff-tip'); toasts = [];
      await _ffShuffle(['L1.ART.S10-01A']);
      if (!toasts.some(x => x.indexOf('Tip: swap two pictures') === 0)) throw new Error('no tip: ' + toasts.join(' | '));
      toasts = []; await _ffShuffle(['L1.ART.S10-01A']);
      if (toasts.some(x => x.indexOf('Tip:') === 0)) throw new Error('the tip came back');
    });
    window.__done = true;
  `;
  try { window.eval('(async () => {\n' + src + '\n' + testBlock + '\n})()'); } catch (e) { console.error('LOAD/RUN FAILED:', e.message); process.exit(1); }
  for (let i = 0; i < 100 && !window.__done; i++) await new Promise(r => setTimeout(r, 50));
  const all = window.__testResults || [];
  const bad = all.filter(r => !r.ok);
  all.forEach(r => console.log((r.ok ? 'OK:  ' : 'FAIL:') + ' ' + r.label + (r.ok ? '' : ' -> ' + r.err)));
  console.log('\n--- Summary ---');
  console.log(bad.length || !all.length ? bad.length + ' FAILURES' : 'ALL PASSED (' + all.length + ')');
  process.exit(bad.length || !all.length ? 1 : 0);
})();
