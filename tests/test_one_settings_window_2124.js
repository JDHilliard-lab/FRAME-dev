// 21.24: "I think it would be good if we kept the settings page one size as you shuffle through the
// different settings Unit, Frame effects, elevations, display. For example there is a button that
// goes to elevations then another button says elevation which opens up the elevations version
// settings" (Jordan). The Elevations tab IS the drafting controls now (borrowed from #precisionModal,
// which keeps every id), every way in opens Settings there, and the card is one size for all tabs.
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
    _autosaveToldUser = true; scheduleAutosave = () => {};
    let pushes = 0; pushHistory = () => { pushes++; };
    const modal = () => document.getElementById('appSettingsModal');
    const home = () => !!document.querySelector('#precisionModal .es-card > .es-grid');
    __check('EXACT ASK: the Elevations tab shows the controls, not a button to another window', () => {
      openAppSettings('elev');
      if (modal().querySelector('#appSettingsElevBtn')) throw new Error('still a hand-off button');
      ['annotColorSwatches', 'hangHeight', 'baseboardHeight', 'gridSize', 'spacingEQToggle', 'personShadeSwatches'].forEach(id => {
        if (!modal().querySelector('#appSettingsBody #' + id)) throw new Error('#' + id + ' is not on the tab');
      });
      if (document.querySelectorAll('#hangHeight').length !== 1) throw new Error('the controls were copied, not moved (duplicate ids)');
      modal().remove();
    });
    __check('EXACT ASK: the Layout Guides gear opens the same window, on Elevations', () => {
      openPrecisionModal();
      if (!modal() || _appSettingsTab !== 'elev') throw new Error('did not open Settings on Elevations');
      if (document.getElementById('precisionModal').style.display === 'flex') throw new Error('the second window opened too');
      modal().remove();
    });
    __check('the tab fills the controls from the project when it opens', () => {
      document.getElementById('hangHeight').value = '1';
      openAppSettings('elev');
      if (document.getElementById('hangHeight').value === '1') throw new Error('the hang height box was not seeded');
      modal().remove();
    });
    __check('the controls go home on Done, on Escape and on another tab, and closing is one undo step', () => {
      openAppSettings('elev'); pushes = 0;
      modal().querySelector('[data-modal-close]').click();
      if (modal() || !home()) throw new Error('Done: ' + home());
      if (pushes !== 1) throw new Error(pushes + ' history pushes on close');
      openAppSettings('elev');
      document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      if (modal() || !home()) throw new Error('Escape lost the controls');
      openAppSettings('elev');
      modal().querySelector('[data-settings-tab="units"]').click();
      if (!home()) throw new Error('switching tab left them in the dead body');
      modal().remove();
      if (!home()) throw new Error('gone after close');
    });
    __check('EXACT ASK: one size for every tab', () => {
      const sizes = ['units', 'fx', 'elev', 'display'].map(k => { openAppSettings(k); const c = document.getElementById('appSettingsCard'); const s = c.style.width + '|' + c.style.height; modal().remove(); return s; });
      if (new Set(sizes).size !== 1) throw new Error(sizes.join(' / '));
      if (sizes[0].indexOf('min(') < 0 || sizes[0].split('min(').length < 3) throw new Error('not a fixed width and height: ' + sizes[0]);
      openAppSettings('units');
      if ((document.getElementById('appSettingsBody').style.overflowY || '') !== 'auto') throw new Error('a short window cannot scroll the body');
      modal().remove();
    });
  `;
  const quiet = console.error; console.error = () => {};
  try { window.eval(src + '\n' + testBlock); } catch (e) { console.error = quiet; console.error('LOAD FAILED:', e.message); process.exit(1); }
  console.error = quiet;
  let fail = 0; const all = window.__r || [];
  all.forEach(r => { if (r.ok) console.log('OK:   ' + r.label); else { fail++; console.log('FAIL: ' + r.label + ' -> ' + r.err); } });
  console.log('\n--- Summary ---');
  console.log(fail ? fail + ' FAILURES' : 'ALL PASSED (' + all.length + ')');
  process.exit(fail || !all.length ? 1 : 0);
})();
