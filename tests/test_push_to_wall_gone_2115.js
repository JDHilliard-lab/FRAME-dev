// 21.15: "do you think we need this push to wall button anymore?" (Jordan). No: + Add Wall hangs a
// code on its own wall, Add frames on a wall adds pieces to it, and the one thing only Push to Wall
// did (New elevation for this graphic) moved into + Add Wall (test_drafting_standard_travels).
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const APP = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const HTML = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
let pass = 0, fail = 0;
const check = (label, fn) => { try { fn(); pass++; console.log('OK:   ' + label); } catch (e) { fail++; console.log('FAIL: ' + label + ' -> ' + e.message); } };
check('EXACT ASK: the Push to Wall selector and Send button are gone from Items', () => {
  if (HTML.indexOf('dashPushSelector') >= 0) throw new Error('selector still in index.html');
  if (HTML.indexOf('pushFrameToElevation') >= 0) throw new Error('Send still in index.html');
});
check('nothing in app.js still drives it', () => {
  ['dashPushSelector', 'pushFrameToElevation', 'populateDashPushSelector'].forEach(n => { if (APP.indexOf(n) >= 0) throw new Error(n); });
});
check('the tour no longer stops on it, and Help no longer tells you to use it', () => {
  const a = APP.indexOf('const FRAME_TOUR = ['), b = APP.indexOf('const FRAME_TOUR_PHONE = [');
  if (APP.slice(a, b).indexOf('Push to Wall') >= 0) throw new Error('tour');
  const h = APP.indexOf('const HELP_REFERENCE_DATA'); const hv = APP.indexOf("title: `What's new`", h);
  if (APP.slice(h, hv).indexOf('Push to Wall') >= 0) throw new Error('Help reference');
  if (APP.indexOf('Import Frames') >= 0) throw new Error('the empty-wall hint names a button that does not exist');
});
check('+ Add Wall routes a lone flat graphic to its own wall', () => {
  const i = APP.indexOf('function _placementHang('); const body = APP.slice(i, APP.indexOf('\n}\n', i));
  if (body.indexOf('_isFlatGraphic(') < 0 || body.indexOf('_flatGraphicWall(') < 0) throw new Error(body);
});
check('the Items toolbar keeps its icon buttons, pushed to the right', () => {
  const i = HTML.indexOf('<div class="dash-toolbar"'); const t = HTML.slice(i, HTML.indexOf('dashViewToggle', i));
  if (t.indexOf('justify-content:flex-end') < 0) throw new Error('not right-aligned');
  if (t.indexOf('exportDashNativePNG()') < 0) throw new Error('PNG button gone');
});
console.log('\n--- Summary ---');
console.log(fail ? fail + ' FAILURES' : 'ALL PASSED (' + pass + ')');
process.exit(fail ? 1 : 0);
